-- Run once on a clean disposable Supabase instance after schema.sql.
-- Use only SQL fixtures. Browser-level tests must exercise real sign-up separately.
begin;
insert into auth.users(id, aud, role)
select id::uuid,'authenticated','authenticated'
from unnest(array[
 '00000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000002',
 '00000000-0000-4000-8000-000000000003',
 '00000000-0000-4000-8000-000000000004'
]) as f(id);

set local role authenticated;
do $test$
declare
 a constant uuid := '00000000-0000-4000-8000-000000000001';
 b constant uuid := '00000000-0000-4000-8000-000000000002';
 c constant uuid := '00000000-0000-4000-8000-000000000003';
 d constant uuid := '00000000-0000-4000-8000-000000000004';
 sa constant uuid := gen_random_uuid();
 sb constant uuid := gen_random_uuid();
 sc constant uuid := gen_random_uuid();
 token constant uuid := gen_random_uuid();
 r uuid;
 dm uuid;
 msg bigint;
 v bigint;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.save_profile('alpha','Alpha');
 perform public.touch();
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.save_profile('bravo','Bravo');
 if exists(select from public.profiles where id=a) then raise exception 'directory leaked'; end if;
 perform public.request_friend('@alpha');
 begin
  perform public.answer_friend(b,true);
  raise exception 'sender self-approved';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.save_profile('charlie','Charlie');
 perform public.request_friend('alpha');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.answer_friend(b,true);
 perform public.answer_friend(c,true);
 if (select count(*) from public.friends where accepted)<>2 then raise exception 'friend count'; end if;
 dm := public.open_dm(b);
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.open_dm(a)<>dm then raise exception 'duplicate DM'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 r := public.create_room('Closed', 'private');
 perform public.invite_member(r,'bravo');
 perform public.invite_member(r,'charlie');
 msg := public.send_message(r,'hello',token);
 if msg<>public.send_message(r,'hello',token) then raise exception 'retry duplicated message'; end if;
 perform public.send_message(r,'https://www.youtube.com/watch?v=00000000000',gen_random_uuid(),'youtube');
 perform public.send_message(r,'https://open.spotify.com/track/0000000000000000000000',gen_random_uuid(),'spotify');
 begin
  perform public.send_message(r,'https://bad.invalid/track',gen_random_uuid(),'spotify');
  raise exception 'noncanonical link accepted';
 exception when check_violation then null;
 end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select from public.messages where room_id=r) then raise exception 'history before consent'; end if;
 perform public.answer_invite(r,true);
 if (select count(*) from public.messages where room_id=r)<>3 then raise exception 'history after acceptance'; end if;
 begin
  perform public.set_role(r,b,'mod');
  raise exception 'member self-promoted';
 exception when insufficient_privilege then null;
 end;
 begin
  update public.members set role='mod' where user_id=b;
  raise exception 'direct update accepted';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.answer_invite(r,true);
 if exists(select from public.rooms where id=dm) then raise exception 'DM leak'; end if;
 perform set_config('request.jwt.claim.sub',d::text,true);
 perform public.save_profile('delta','Delta');
 if exists(select from public.rooms where id=r) then raise exception 'outsider sees room'; end if;
 begin
  perform public.send_message(r,'intrusion',gen_random_uuid());
  raise exception 'outsider wrote message';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin
  perform public.signal(r,null,'hello',jsonb_build_object('type','hello','session',sb,'mode','live'));
  raise exception 'member started a live';
 exception when insufficient_privilege then null;
 end;
 perform public.signal(r,null,'hello',jsonb_build_object('type','hello','session',sb,'mode','voice'));
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.signal(r,null,'hello',jsonb_build_object('type','hello','session',sa,'mode','video'));
 v := public.signal(r,b,'welcome',jsonb_build_object('type','welcome','session',sa,'mode','video','target',sb));
 perform set_config('request.jwt.claim.sub',b::text,true);
 if not exists(select from public.signals where id=v) then raise exception 'unicast missing'; end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.signal(r,null,'hello',jsonb_build_object('type','hello','session',sc,'mode','watch'));
 if exists(select from public.signals where id=v) then raise exception 'unicast exposed'; end if;
 begin
  perform public.signal(r,b,'welcome',jsonb_build_object('type','welcome','session',sc,'mode','watch','target',sb));
  raise exception 'mixing a live and a conversation';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.set_role(r,b,'mod');
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.kick_member(r,c);
 perform set_config('request.jwt.claim.sub',c::text,true);
 if exists(select from public.messages where room_id=r) then raise exception 'kick failed'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.block_user(b);
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select from public.rooms where id=dm) or exists(select from public.messages where author=a)
   or exists(select from public.signals where sender=a) then raise exception 'block failed'; end if;
 begin
  perform public.signal(r,a,'welcome',jsonb_build_object('type','welcome','session',sb,'mode','voice','target',sa));
  raise exception 'signal across block';
 exception when insufficient_privilege then null;
 end;
 begin
  perform public.open_dm(a);
  raise exception 'DM reopened after block';
 exception when insufficient_privilege then null;
 end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.unblock_user(b);
 if exists(select from public.rooms where id=dm) then raise exception 'unblock restored friendship'; end if;
 perform public.create_room('Club','community');
 perform public.create_room('Group','group');
 perform public.create_room('Tracks','music');
end;
$test$;
set local role anon;
do $$
begin
 begin
  perform public.create_room('unauthorized','group');
  raise exception 'anon created room';
 exception when insufficient_privilege then null;
 end;
end;
$$;
rollback;
