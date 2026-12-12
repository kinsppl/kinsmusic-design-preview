begin;
alter table kinsmusic.song_requests alter column video_id drop not null;
alter table kinsmusic.song_requests add column announcement_text text;
alter table kinsmusic.song_requests add constraint queue_content_kind check (
 (video_id is not null and announcement_text is null) or
 (video_id is null and announcement_text is not null and char_length(btrim(announcement_text)) between 1 and 200)
);
create table kinsmusic_private.voice_announcements (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references kinsmusic.sessions(id) on delete cascade,
 message text not null check (char_length(btrim(message)) between 1 and 200),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 queue_id uuid unique references kinsmusic.song_requests(id),
 created_at timestamptz not null default now(),
 check ((status='approved') = (queue_id is not null))
);
alter table kinsmusic_private.voice_announcements enable row level security;
revoke all on kinsmusic_private.voice_announcements from public,anon,authenticated;
grant all on kinsmusic_private.voice_announcements to service_role;
create function kinsmusic.review_voice_announcement(p_id uuid,p_approve boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare a kinsmusic_private.voice_announcements; q uuid;
begin
 select * into a from kinsmusic_private.voice_announcements where id=p_id for update;
 if not found then raise exception 'Announcement not found'; end if;
 if a.status='approved' and p_approve then return a.queue_id; end if;
 if a.status<>'pending' then raise exception 'Already reviewed'; end if;
 if p_approve then
  perform 1 from kinsmusic.sessions where id=a.session_id and status='open' for update;
  if not found then raise exception 'Session unavailable'; end if;
  insert into kinsmusic.song_requests(session_id,video_id,title,channel_title,announcement_text)
  values(a.session_id,null,'Voice announcement','Kinsmusic',a.message) returning id into q;
  update kinsmusic_private.voice_announcements set status='approved',queue_id=q where id=p_id;
 else
  update kinsmusic_private.voice_announcements set status='rejected' where id=p_id;
 end if;
 return q;
end $$;
revoke all on function kinsmusic.review_voice_announcement(uuid,boolean) from public,anon,authenticated;
grant execute on function kinsmusic.review_voice_announcement(uuid,boolean) to service_role;
commit;

begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('announcement-audio','announcement-audio',false,2000000,array['audio/mpeg'])
on conflict (id) do nothing;
alter table kinsmusic_private.voice_announcements add column audio_path text unique;
create table kinsmusic_private.announcement_audio_budget (
 day date primary key,
 characters integer not null default 0 check(characters>=0)
);
alter table kinsmusic_private.announcement_audio_budget enable row level security;
revoke all on kinsmusic_private.announcement_audio_budget from public,anon,authenticated;
grant all on kinsmusic_private.announcement_audio_budget to service_role;
create function kinsmusic.reserve_announcement_audio(p_characters integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare used integer; d date := (now() at time zone 'UTC')::date;
begin
 if p_characters is null or p_characters not between 1 and 200 then return false; end if;
 insert into kinsmusic_private.announcement_audio_budget(day) values(d) on conflict do nothing;
 select characters into used from kinsmusic_private.announcement_audio_budget where day=d for update;
 if used+p_characters>3000 then return false; end if;
 update kinsmusic_private.announcement_audio_budget set characters=characters+p_characters where day=d;
 return true;
end $$;
revoke all on function kinsmusic.reserve_announcement_audio(integer) from public,anon,authenticated;
grant execute on function kinsmusic.reserve_announcement_audio(integer) to service_role;
commit;

begin;
alter table kinsmusic_private.voice_announcements add column capability text;
alter table kinsmusic_private.voice_announcements add column submitted_at timestamptz;
create function kinsmusic.create_announcement_preview(p_slug text,p_id uuid,p_message text,p_capability text) returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 select id into sid from kinsmusic.sessions where slug=p_slug and status='open' and submissions_open;
 if sid is null or length(p_capability)<>72 then return false; end if;
 if not kinsmusic.reserve_announcement_audio(char_length(p_message)) then return false; end if;
 insert into kinsmusic_private.voice_announcements(id,session_id,message,capability) values(p_id,sid,p_message,p_capability);
 return true;
end $$;
create function kinsmusic.complete_announcement_preview(p_id uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$
begin
 update kinsmusic_private.voice_announcements set audio_path=p_path where id=p_id and audio_path is null and p_path=p_id::text||'.mp3';
 if not found then raise exception 'Preview unavailable'; end if;
end $$;
create function kinsmusic.submit_announcement_preview(p_slug text,p_id uuid,p_capability text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a kinsmusic_private.voice_announcements;
begin
 update kinsmusic_private.voice_announcements v set submitted_at=coalesce(v.submitted_at,now())
 from kinsmusic.sessions s where v.id=p_id and v.capability=p_capability and v.session_id=s.id and s.slug=p_slug and s.status='open' and s.submissions_open and v.audio_path is not null and v.status='pending' returning v.* into a;
 if not found then return null; end if;
 return jsonb_build_object('message',a.message);
end $$;
create or replace function kinsmusic.review_voice_announcement(p_id uuid,p_approve boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare a kinsmusic_private.voice_announcements; q uuid;
begin
 select * into a from kinsmusic_private.voice_announcements where id=p_id for update;
 if not found or a.submitted_at is null or a.audio_path is null then raise exception 'Announcement unavailable'; end if;
 if a.status='approved' and p_approve then return a.queue_id; end if;
 if a.status<>'pending' then raise exception 'Already reviewed'; end if;
 if p_approve then
 perform 1 from kinsmusic.sessions where id=a.session_id and status='open' for update;
 if not found then raise exception 'Session unavailable'; end if;
 insert into kinsmusic.song_requests(session_id,video_id,title,channel_title,announcement_text) values(a.session_id,null,'Voice announcement','Kinsmusic',a.message) returning id into q;
 update kinsmusic_private.voice_announcements set status='approved',queue_id=q where id=p_id;
 else update kinsmusic_private.voice_announcements set status='rejected' where id=p_id;
 end if;
 return q;
end $$;
revoke all on function kinsmusic.create_announcement_preview(text,uuid,text,text),kinsmusic.complete_announcement_preview(uuid,text),kinsmusic.submit_announcement_preview(text,uuid,text) from public,anon,authenticated;
grant execute on function kinsmusic.create_announcement_preview(text,uuid,text,text),kinsmusic.complete_announcement_preview(uuid,text),kinsmusic.submit_announcement_preview(text,uuid,text) to service_role;
commit;

begin;
create function kinsmusic.approved_announcement_audio(p_queue uuid) returns text language sql security definer set search_path='' as $$
select a.audio_path from kinsmusic_private.voice_announcements a join kinsmusic.song_requests r on r.id=a.queue_id join kinsmusic.sessions s on s.id=r.session_id where a.queue_id=p_queue and a.status='approved' and r.status in ('queued','playing') and s.status='open';
$$;
revoke all on function kinsmusic.approved_announcement_audio(uuid) from public,anon,authenticated;
grant execute on function kinsmusic.approved_announcement_audio(uuid) to service_role;
commit;
