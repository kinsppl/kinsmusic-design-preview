-- Tests for shared-paid-extras.sql. Run after the three shared files on an empty test database.
insert into auth.users values ('00000000-0000-0000-0000-0000000000a1');
insert into kinsmusic.sessions(id,slug,venue,status,submissions_open) values ('00000000-0000-0000-0000-000000000001','t-open','Test','open',true);
insert into kinsmusic.song_requests(id,session_id,video_id,title,public_note) values
 ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001','abcdefghijk','Played with approved note','Hi'),
 ('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000001','abcdefghijl','Played, note never approved',null),
 ('00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000001','abcdefghijm','Removed',null),
 ('00000000-0000-0000-0000-000000000014','00000000-0000-0000-0000-000000000001','abcdefghijn','Still queued',null);
-- Paid voice: open, held, attached.
select kinsmusic.extras_open_checkout('voice','cs_1',null,'dev1','Hi','00000000-0000-0000-0000-000000000011');
select (kinsmusic.extras_mark_held('cs_1','pi_1')).status;
select kinsmusic.extras_open_checkout('voice','cs_2',null,'dev1','Hello',null);
select (kinsmusic.extras_mark_held('cs_2','pi_2')).status;
do $$ begin perform kinsmusic.extras_attach('cs_2','00000000-0000-0000-0000-000000000012','other-phone'); raise exception 'attach by another phone should fail'; exception when sqlstate 'P0002' then null; end $$;
select (kinsmusic.extras_attach('cs_2','00000000-0000-0000-0000-000000000012','dev1')).request_id;
-- Paid move up on a removed song, and on a song still queued.
select kinsmusic.extras_open_checkout('move_up','cs_3',null,'dev1',null,'00000000-0000-0000-0000-000000000013');
select (kinsmusic.extras_mark_held('cs_3','pi_3')).status;
select kinsmusic.extras_open_checkout('move_up','cs_4',null,'dev1',null,'00000000-0000-0000-0000-000000000014');
select (kinsmusic.extras_mark_held('cs_4','pi_4')).status;
-- Free: one a day per kind.
select kinsmusic.extras_use_free('move_up','00000000-0000-0000-0000-0000000000a1','dev2','00000000-0000-0000-0000-000000000011',null) is not null;
do $$ begin perform kinsmusic.extras_use_free('move_up','00000000-0000-0000-0000-0000000000a1','dev2','00000000-0000-0000-0000-000000000014',null); raise exception 'second free move up should fail'; exception when unique_violation then null; end $$;
select kinsmusic.extras_allowance('00000000-0000-0000-0000-0000000000a1')::text;
update kinsmusic.song_requests set status='played' where id in ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012');
update kinsmusic.song_requests set status='removed' where id='00000000-0000-0000-0000-000000000013';
-- Expect: cs_1 capture (approved, played), cs_2 cancel not_approved, cs_3 cancel removed, free move up on 11 capture (done), cs_4 not due.
select string_agg(e.checkout_id||':'||d.action||':'||d.reason,' ' order by e.checkout_id) from kinsmusic.extras_due() d join kinsmusic_private.extras e on e.id=d.id where e.method='paid';
select string_agg(d.method||':'||d.action,' ') from kinsmusic.extras_due() d where d.method='free';
do $$ declare r record; begin for r in select * from kinsmusic.extras_due() loop perform kinsmusic.extras_settled(r.id,case when r.action='capture' then case when r.method='free' then 'done' else 'captured' end else 'canceled' end,r.reason); end loop; end $$;
select count(*) from kinsmusic.extras_due();
-- A given-back free one frees today's slot.
select kinsmusic.extras_use_free('voice','00000000-0000-0000-0000-0000000000a1','dev2','00000000-0000-0000-0000-000000000014','Yo') is not null;
select kinsmusic.extras_reject_voice('00000000-0000-0000-0000-000000000014');
do $$ declare r record; begin for r in select * from kinsmusic.extras_due() loop perform kinsmusic.extras_settled(r.id,case when r.action='capture' then 'done' else 'canceled' end,r.reason); end loop; end $$;
select kinsmusic.extras_allowance('00000000-0000-0000-0000-0000000000a1')::text;
-- Notices for phone dev1: the two dropped holds, newest first, with song titles.
select string_agg(n->>'reason'||'/'||(n->>'title'),' | ') from jsonb_array_elements(kinsmusic.extras_notices('dev1',null)) n;
select kinsmusic.extras_seen('dev1',null,array(select (n->>'id')::uuid from jsonb_array_elements(kinsmusic.extras_notices('dev1',null)) n));
select count(*) from jsonb_array_elements(kinsmusic.extras_notices('dev1',null)) n where (n->>'seen')::boolean=false;
-- Guests can't read the table.
set role anon;
do $$ begin perform 1 from kinsmusic_private.extras; raise exception 'anon can read extras'; exception when insufficient_privilege then null; end $$;
reset role;
select 'ALL TESTS RAN';
