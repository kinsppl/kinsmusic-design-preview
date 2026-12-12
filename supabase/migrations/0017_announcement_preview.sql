begin;
alter table private.voice_announcements add column capability text;
alter table private.voice_announcements add column submitted_at timestamptz;
create function public.create_announcement_preview(p_slug text,p_id uuid,p_message text,p_capability text) returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 select id into sid from public.sessions where slug=p_slug and status='open' and submissions_open;
 if sid is null or length(p_capability)<>72 then return false; end if;
 if not public.reserve_announcement_audio(char_length(p_message)) then return false; end if;
 insert into private.voice_announcements(id,session_id,message,capability) values(p_id,sid,p_message,p_capability);
 return true;
end $$;
create function public.complete_announcement_preview(p_id uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$
begin
 update private.voice_announcements set audio_path=p_path where id=p_id and audio_path is null and p_path=p_id::text||'.mp3';
 if not found then raise exception 'Preview unavailable'; end if;
end $$;
create function public.submit_announcement_preview(p_slug text,p_id uuid,p_capability text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.voice_announcements;
begin
 update private.voice_announcements v set submitted_at=coalesce(v.submitted_at,now())
 from public.sessions s where v.id=p_id and v.capability=p_capability and v.session_id=s.id and s.slug=p_slug and s.status='open' and s.submissions_open and v.audio_path is not null and v.status='pending' returning v.* into a;
 if not found then return null; end if;
 return jsonb_build_object('message',a.message);
end $$;
create or replace function public.review_voice_announcement(p_id uuid,p_approve boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare a private.voice_announcements; q uuid;
begin
 select * into a from private.voice_announcements where id=p_id for update;
 if not found or a.submitted_at is null or a.audio_path is null then raise exception 'Announcement unavailable'; end if;
 if a.status='approved' and p_approve then return a.queue_id; end if;
 if a.status<>'pending' then raise exception 'Already reviewed'; end if;
 if p_approve then
 perform 1 from public.sessions where id=a.session_id and status='open' for update;
 if not found then raise exception 'Session unavailable'; end if;
 insert into public.song_requests(session_id,video_id,title,channel_title,announcement_text) values(a.session_id,null,'Voice announcement','Kinsmusic',a.message) returning id into q;
 update private.voice_announcements set status='approved',queue_id=q where id=p_id;
 else update private.voice_announcements set status='rejected' where id=p_id;
 end if;
 return q;
end $$;
revoke all on function public.create_announcement_preview(text,uuid,text,text),public.complete_announcement_preview(uuid,text),public.submit_announcement_preview(text,uuid,text) from public,anon,authenticated;
grant execute on function public.create_announcement_preview(text,uuid,text,text),public.complete_announcement_preview(uuid,text),public.submit_announcement_preview(text,uuid,text) to service_role;
commit;
