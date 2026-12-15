-- Tests for shared-radio.sql. Run on a fresh test database after the shared files.
\set ON_ERROR_STOP 1
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values
  ('00000000-0000-0000-0000-0000000000a1','radio-test','Test','open',true),
  ('00000000-0000-0000-0000-0000000000a2','radio-closed','Test','closed',false);

-- Three songs asked for 20 minutes ago, 3, 4 and 5 minutes long. The second one has a voice message.
insert into kinsmusic.song_requests(id,session_id,video_id,title,duration_seconds,created_at,public_note) values
  ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','aaaaaaaaaaa','One',180,now()-interval '20 minutes',null),
  ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a1','bbbbbbbbbbb','Two',240,now()-interval '20 minutes','For my mom'),
  ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000a1','ccccccccccc','Three',300,now()-interval '20 minutes',null);

set role anon;
do $$ begin
  if has_function_privilege(current_user,'kinsmusic.radio_tick(text)','EXECUTE') then raise exception 'guests can move the queue'; end if;
end $$;
reset role;

set role service_role;
do $$ declare n integer; s1 timestamptz; s2 timestamptz; begin
  -- Nothing playing yet: the first song starts now.
  n := kinsmusic.radio_tick('radio-test');
  if n <> 1 then raise exception 'first tick made % changes, expected 1', n; end if;
  if (select status from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000b1') <> 'playing' then raise exception 'first song not playing'; end if;
  if (select current_request_id from kinsmusic.playback_state where session_id='00000000-0000-0000-0000-0000000000a1') <> '00000000-0000-0000-0000-0000000000b1' then raise exception 'state not pointing at first song'; end if;

  -- Called again right away: nothing is due.
  if kinsmusic.radio_tick('radio-test') <> 0 then raise exception 'second tick changed something'; end if;

  -- Pretend the first song started 3 minutes 5 seconds ago: it ends, and the second starts exactly when it ended.
  update kinsmusic.song_requests set started_at = now() - interval '185 seconds' where id='00000000-0000-0000-0000-0000000000b1';
  n := kinsmusic.radio_tick('radio-test');
  if n <> 2 then raise exception 'end-and-start made % changes, expected 2', n; end if;
  select finished_at into s1 from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000b1';
  select started_at into s2 from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000b2';
  if s1 <> s2 then raise exception 'second song did not start the moment the first ended'; end if;
  if (select status from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000b1') <> 'played' then raise exception 'first song not played'; end if;

  -- The second song has a voice message, so it gets 8 extra seconds: at 4 minutes 4 seconds it is still on.
  update kinsmusic.song_requests set started_at = now() - interval '244 seconds' where id='00000000-0000-0000-0000-0000000000b2';
  if kinsmusic.radio_tick('radio-test') <> 0 then raise exception 'voice message time not counted'; end if;

  -- Nobody checked for a long time: both remaining songs have finished; the queue is empty and idle.
  update kinsmusic.song_requests set started_at = now() - interval '2 hours' where id='00000000-0000-0000-0000-0000000000b2';
  n := kinsmusic.radio_tick('radio-test');
  if n <> 3 then raise exception 'catch-up made % changes, expected 3', n; end if;
  if exists(select 1 from kinsmusic.song_requests where session_id='00000000-0000-0000-0000-0000000000a1' and status in ('queued','playing')) then raise exception 'songs left after catch-up'; end if;
  if (select status from kinsmusic.playback_state where session_id='00000000-0000-0000-0000-0000000000a1') <> 'idle' then raise exception 'not idle'; end if;

  -- A new request on an empty queue starts right away, not in the past.
  insert into kinsmusic.song_requests(id,session_id,video_id,title,duration_seconds) values
    ('00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000a1','ddddddddddd','Four',200);
  n := kinsmusic.radio_tick('radio-test');
  if n <> 1 then raise exception 'new request tick made %', n; end if;
  if (select started_at from kinsmusic.song_requests where id='00000000-0000-0000-0000-0000000000b4') < now() - interval '5 seconds' then raise exception 'new song started in the past'; end if;

  -- Closed sessions are left alone.
  if kinsmusic.radio_tick('radio-closed') <> 0 then raise exception 'closed session moved'; end if;
  if kinsmusic.radio_tick('no-such-session') <> 0 then raise exception 'unknown session moved'; end if;
end $$;
reset role;
select 'RADIO TESTS RAN' as result;
