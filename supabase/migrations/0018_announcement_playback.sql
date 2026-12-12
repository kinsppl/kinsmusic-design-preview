begin;
create function public.approved_announcement_audio(p_queue uuid) returns text language sql security definer set search_path='' as $$
select a.audio_path from private.voice_announcements a join public.song_requests r on r.id=a.queue_id join public.sessions s on s.id=r.session_id where a.queue_id=p_queue and a.status='approved' and r.status in ('queued','playing') and s.status='open';
$$;
revoke all on function public.approved_announcement_audio(uuid) from public,anon,authenticated;
grant execute on function public.approved_announcement_audio(uuid) to service_role;
commit;
