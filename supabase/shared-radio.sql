-- Kinsmusic radio: the queue moves on by itself, by the clock.
-- Run once in the Supabase SQL editor, after shared-bootstrap.sql, shared-announcements.sql and shared-paid-extras.sql.
--
-- Before: one host phone told the server when a song ended. Now every phone can play, so the
-- server decides what is on: each song starts when the one before it ends (its length from
-- YouTube, plus a few seconds for a voice message). Every phone that taps Play joins at the
-- same spot, like a radio station.

-- How many seconds a queue item takes from start to end.
create or replace function kinsmusic.radio_slot(p_video text, p_duration integer, p_note text)
returns integer language sql immutable set search_path='' as $$
  select case
    when p_video is null then coalesce(p_duration, 20)                                      -- a voice announcement
    else coalesce(p_duration, 240) + case when nullif(btrim(coalesce(p_note,'')),'') is null then 0 else 8 end
  end
$$;

-- Moves the queue on for one session: ends songs whose time is up and starts the next ones.
-- Returns how many changes it made (0 when nothing was due). Safe to call often.
create or replace function kinsmusic.radio_tick(p_slug text)
returns integer language plpgsql security definer set search_path='' as $$
declare
  sid uuid;
  cur record;
  nxt uuid;
  ends timestamptz;
  start_at timestamptz;
  changes integer := 0;
begin
  select id into sid from kinsmusic.sessions where slug = p_slug and status = 'open' for update;
  if sid is null then return 0; end if;
  insert into kinsmusic.playback_state(session_id) values (sid) on conflict do nothing;

  loop
    start_at := null;
    select id, started_at, video_id, duration_seconds, public_note into cur
      from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1 for update;
    if found then
      ends := coalesce(cur.started_at, now()) + make_interval(secs => kinsmusic.radio_slot(cur.video_id, cur.duration_seconds, cur.public_note));
      exit when ends > now();                       -- still playing
      update kinsmusic.song_requests set status = 'played', finished_at = ends where id = cur.id;
      start_at := ends;                             -- the next song starts the moment this one ended
      changes := changes + 1;
    end if;

    select id into nxt from kinsmusic.song_requests
      where session_id = sid and status = 'queued'
      order by priority_rank desc, position limit 1 for update;
    exit when nxt is null;                          -- nothing left: the queue waits for a request
    update kinsmusic.song_requests
      set status = 'playing', started_at = greatest(coalesce(start_at, now()), created_at)
      where id = nxt;
    changes := changes + 1;
    exit when changes > 400;                        -- safety stop
  end loop;

  if changes > 0 then
    update kinsmusic.playback_state ps
      set current_request_id = p.id,
          status = case when p.id is null then 'idle' else 'playing' end,
          revision = ps.revision + 1,
          updated_at = now()
      from (select (select id from kinsmusic.song_requests where session_id = sid and status = 'playing' limit 1) as id) p
      where ps.session_id = sid;
  end if;
  return changes;
end $$;

revoke all on function kinsmusic.radio_tick(text) from public, anon, authenticated;
grant execute on function kinsmusic.radio_tick(text) to service_role;
grant execute on function kinsmusic.radio_slot(text, integer, text) to anon, authenticated, service_role;
