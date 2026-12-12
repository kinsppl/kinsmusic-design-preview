begin;
alter table public.song_requests alter column video_id drop not null;
alter table public.song_requests add column announcement_text text;
alter table public.song_requests add constraint queue_content_kind check (
 (video_id is not null and announcement_text is null) or
 (video_id is null and announcement_text is not null and char_length(btrim(announcement_text)) between 1 and 200)
);
create table private.voice_announcements (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.sessions(id) on delete cascade,
 message text not null check (char_length(btrim(message)) between 1 and 200),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 queue_id uuid unique references public.song_requests(id),
 created_at timestamptz not null default now(),
 check ((status='approved') = (queue_id is not null))
);
alter table private.voice_announcements enable row level security;
revoke all on private.voice_announcements from public,anon,authenticated;
grant all on private.voice_announcements to service_role;
create function public.review_voice_announcement(p_id uuid,p_approve boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare a private.voice_announcements; q uuid;
begin
 select * into a from private.voice_announcements where id=p_id for update;
 if not found then raise exception 'Announcement not found'; end if;
 if a.status='approved' and p_approve then return a.queue_id; end if;
 if a.status<>'pending' then raise exception 'Already reviewed'; end if;
 if p_approve then
  perform 1 from public.sessions where id=a.session_id and status='open' for update;
  if not found then raise exception 'Session unavailable'; end if;
  insert into public.song_requests(session_id,video_id,title,channel_title,announcement_text)
  values(a.session_id,null,'Voice announcement','Kinsmusic',a.message) returning id into q;
  update private.voice_announcements set status='approved',queue_id=q where id=p_id;
 else
  update private.voice_announcements set status='rejected' where id=p_id;
 end if;
 return q;
end $$;
revoke all on function public.review_voice_announcement(uuid,boolean) from public,anon,authenticated;
grant execute on function public.review_voice_announcement(uuid,boolean) to service_role;
commit;
