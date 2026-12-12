begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('announcement-audio','announcement-audio',false,2000000,array['audio/mpeg'])
on conflict (id) do nothing;
alter table private.voice_announcements add column audio_path text unique;
create table private.announcement_audio_budget (
 day date primary key,
 characters integer not null default 0 check(characters>=0)
);
alter table private.announcement_audio_budget enable row level security;
revoke all on private.announcement_audio_budget from public,anon,authenticated;
grant all on private.announcement_audio_budget to service_role;
create function public.reserve_announcement_audio(p_characters integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare used integer; d date := (now() at time zone 'UTC')::date;
begin
 if p_characters is null or p_characters not between 1 and 200 then return false; end if;
 insert into private.announcement_audio_budget(day) values(d) on conflict do nothing;
 select characters into used from private.announcement_audio_budget where day=d for update;
 if used+p_characters>3000 then return false; end if;
 update private.announcement_audio_budget set characters=characters+p_characters where day=d;
 return true;
end $$;
revoke all on function public.reserve_announcement_audio(integer) from public,anon,authenticated;
grant execute on function public.reserve_announcement_audio(integer) to service_role;
commit;
