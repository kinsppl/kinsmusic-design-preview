begin;
-- Paid extras: a voice message or a move up, paid $1 or free once a day for signed-in guests.
-- Money is only ever HELD at first (Stripe manual capture). The hold is taken when the extra
-- really happens (the song plays) and cancelled otherwise, so nothing is ever refunded.
-- Apply once, after shared-bootstrap.sql and shared-announcements.sql.

create table kinsmusic_private.extras (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('voice','move_up')),
  method text not null check (method in ('paid','free')),
  -- pending: Stripe page opened. held: $1 on hold. used: free one used. captured: $1 taken.
  -- done: free one happened. canceled: hold dropped or free one given back. abandoned: Stripe page never finished.
  status text not null check (status in ('pending','held','used','captured','done','canceled','abandoned')),
  request_id uuid references kinsmusic.song_requests(id) on delete set null,
  checkout_id text unique,
  payment_intent text,
  user_id uuid references auth.users(id) on delete set null,
  -- Stable per phone (HMAC of the browser's guest id), so the guest can be told what happened.
  device_hash text not null,
  note text check (char_length(note) <= 100),
  -- Why a hold was dropped: not_approved, removed, not_played, not_used, expired.
  reason text,
  cancel_requested boolean not null default false,
  seen boolean not null default false,
  day date not null default ((now() at time zone 'America/Toronto')::date),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
-- One free voice message and one free move up per account per Toronto day. A given-back one frees the slot.
create unique index extras_one_free_per_day on kinsmusic_private.extras(user_id,kind,day) where method='free' and status in ('used','done');
create index extras_open on kinsmusic_private.extras(status) where status in ('pending','held','used');
create index extras_device on kinsmusic_private.extras(device_hash,created_at desc);

-- A Stripe page was opened for an extra.
create function kinsmusic.extras_open_checkout(p_kind text,p_checkout text,p_user uuid,p_device text,p_note text,p_request uuid)
returns uuid language sql security definer set search_path='' as $$
 insert into kinsmusic_private.extras(kind,method,status,checkout_id,user_id,device_hash,note,request_id)
 values(p_kind,'paid','pending',p_checkout,p_user,p_device,nullif(trim(p_note),''),p_request) returning id;
$$;

-- Stripe confirmed the $1 hold (from the guest's return or the webhook, whichever comes first).
create function kinsmusic.extras_mark_held(p_checkout text,p_intent text)
returns kinsmusic_private.extras language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set status=case when status='pending' then 'held' else status end,payment_intent=coalesce(payment_intent,p_intent)
 where checkout_id=p_checkout returning *;
$$;

-- Attaches a held voice message to the request it was paid for. Only the same phone can do it, once.
create function kinsmusic.extras_attach(p_checkout text,p_request uuid,p_device text)
returns kinsmusic_private.extras language plpgsql security definer set search_path='' as $$
declare e kinsmusic_private.extras;
begin
 update kinsmusic_private.extras set request_id=p_request
 where checkout_id=p_checkout and device_hash=p_device and status='held' and (request_id is null or request_id=p_request) returning * into e;
 if e.id is null then raise exception 'payment not found' using errcode='P0002'; end if;
 return e;
end $$;

-- Uses today's free one. Fails with unique_violation (23505) when it is already used today.
create function kinsmusic.extras_use_free(p_kind text,p_user uuid,p_device text,p_request uuid,p_note text)
returns uuid language sql security definer set search_path='' as $$
 insert into kinsmusic_private.extras(kind,method,status,user_id,device_hash,request_id,note)
 values(p_kind,'free','used',p_user,p_device,p_request,nullif(trim(p_note),'')) returning id;
$$;

-- Links a free one (used before the song existed) to the song it was used for.
create function kinsmusic.extras_link(p_id uuid,p_request uuid)
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set request_id=p_request where id=p_id and method='free' and request_id is null;
$$;

-- What a signed-in guest has left today.
create function kinsmusic.extras_allowance(p_user uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'voice_left',1-count(*) filter (where kind='voice'),
  'move_up_left',1-count(*) filter (where kind='move_up'))
 from kinsmusic_private.extras
 where user_id=p_user and method='free' and status in ('used','done') and day=(now() at time zone 'America/Toronto')::date;
$$;

-- The extras that need settling now, with what to do: capture (take the $1) or cancel (drop the hold).
create function kinsmusic.extras_due()
returns table(id uuid,kind text,method text,payment_intent text,action text,reason text)
language sql stable security definer set search_path='' as $$
 select e.id,e.kind,e.method,e.payment_intent,
  case
   when e.cancel_requested then 'cancel'
   when e.request_id is null then 'cancel'
   when r.status in ('played','skipped') and (e.kind='move_up' or r.public_note is not null) then 'capture'
   else 'cancel' end,
  case
   when e.cancel_requested then coalesce(e.reason,'not_approved')
   when e.request_id is null then case when e.created_at<now()-interval '6 days' then 'expired' else 'not_used' end
   when r.status in ('played','skipped') then 'not_approved'
   when r.status='removed' then 'removed'
   when e.created_at<now()-interval '6 days' then 'expired'
   else 'not_played' end
 from kinsmusic_private.extras e
 left join kinsmusic.song_requests r on r.id=e.request_id
 left join kinsmusic.sessions s on s.id=r.session_id
 where e.status in ('held','used')
  and (
   e.cancel_requested
   or (e.request_id is null and e.created_at<now()-interval '1 hour')
   or r.status in ('played','skipped','removed','failed')
   or (r.status='queued' and s.status='closed')
   or e.created_at<now()-interval '6 days')
 limit 50;
$$;

-- Records the result of settling one extra.
create function kinsmusic.extras_settled(p_id uuid,p_status text,p_reason text)
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set status=p_status,reason=case when p_status='canceled' then p_reason else null end,settled_at=now()
 where id=p_id and status in ('held','used') and p_status in ('captured','done','canceled');
$$;

-- Stripe pages that were opened but never finished.
create function kinsmusic.extras_abandon_stale()
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set status='abandoned',settled_at=now() where status='pending' and created_at<now()-interval '1 day';
$$;

-- You rejected a voice message: its hold (or the free one) is dropped right away.
create function kinsmusic.extras_reject_voice(p_request uuid)
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set cancel_requested=true,reason='not_approved' where request_id=p_request and kind='voice' and status in ('held','used');
$$;

-- What happened to this guest's extras that did not go ahead, newest first (for the notice sheet and History).
create function kinsmusic.extras_notices(p_device text,p_user uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.settled_at desc),'[]'::jsonb) from (
  select e.id,e.kind,e.method,e.reason,e.seen,e.settled_at,e.request_id,r.title
  from kinsmusic_private.extras e left join kinsmusic.song_requests r on r.id=e.request_id
  where e.status='canceled' and e.reason<>'not_used' and (e.device_hash=p_device or (p_user is not null and e.user_id=p_user))
   and e.settled_at>now()-interval '7 days'
  limit 20) x;
$$;

create function kinsmusic.extras_seen(p_device text,p_user uuid,p_ids uuid[])
returns void language sql security definer set search_path='' as $$
 update kinsmusic_private.extras set seen=true where id=any(p_ids) and (device_hash=p_device or (p_user is not null and user_id=p_user));
$$;

-- Moving up now needs a held payment or today's free one: the worker checks that before it calls this.
-- The owner check stays the same as before.
revoke all on table kinsmusic_private.extras from public,anon,authenticated;
revoke all on function
 kinsmusic.extras_open_checkout(text,text,uuid,text,text,uuid),kinsmusic.extras_mark_held(text,text),kinsmusic.extras_attach(text,uuid,text),
 kinsmusic.extras_use_free(text,uuid,text,uuid,text),kinsmusic.extras_link(uuid,uuid),kinsmusic.extras_allowance(uuid),kinsmusic.extras_due(),kinsmusic.extras_settled(uuid,text,text),
 kinsmusic.extras_abandon_stale(),kinsmusic.extras_reject_voice(uuid),kinsmusic.extras_notices(text,uuid),kinsmusic.extras_seen(text,uuid,uuid[])
 from public,anon,authenticated;
grant execute on function
 kinsmusic.extras_open_checkout(text,text,uuid,text,text,uuid),kinsmusic.extras_mark_held(text,text),kinsmusic.extras_attach(text,uuid,text),
 kinsmusic.extras_use_free(text,uuid,text,uuid,text),kinsmusic.extras_link(uuid,uuid),kinsmusic.extras_allowance(uuid),kinsmusic.extras_due(),kinsmusic.extras_settled(uuid,text,text),
 kinsmusic.extras_abandon_stale(),kinsmusic.extras_reject_voice(uuid),kinsmusic.extras_notices(text,uuid),kinsmusic.extras_seen(text,uuid,uuid[])
 to service_role;
commit;
