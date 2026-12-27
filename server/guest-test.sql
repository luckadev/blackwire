-- Disposable Supabase CI only, after schema.sql and guests.sql.
-- Exercise database boundaries, not a substitute for Auth HTTP or media tests.
begin;

-- Isolate the quota fixture. All changes, including this reset, roll back.
delete from bw.guest_days where day_utc=(statement_timestamp() at time zone 'UTC')::date;
do $quota$
begin
  insert into auth.users(id,aud,role,is_anonymous) values
    ('a1234567-89ab-4cde-8000-000000000001','authenticated','authenticated',true),
    ('b1234567-89ab-4cde-8000-000000000002','authenticated','authenticated',true);
  insert into auth.users(id,aud,role,is_anonymous)
    select gen_random_uuid(),'authenticated','authenticated',true from generate_series(3,24);
  begin
    insert into auth.users(id,aud,role,is_anonymous) values
      (gen_random_uuid(),'authenticated','authenticated',true);
    raise exception 'guest #25 admitted';
  exception when sqlstate 'BW024' then null;
  end;
  insert into auth.users(id,aud,role,is_anonymous,email) values
    ('c1234567-89ab-4cde-8000-000000000003','authenticated','authenticated',false,'host@fixtures.invalid'),
    ('d1234567-89ab-4cde-8000-000000000004','authenticated','authenticated',false,'other@fixtures.invalid'),
    ('e1234567-89ab-4cde-8000-000000000005','authenticated','authenticated',false,'last@fixtures.invalid');
  if (select created_count from bw.guest_days where day_utc=(statement_timestamp() at time zone 'UTC')::date)<>24
    then raise exception 'email accounts consumed guest quota'; end if;
end;
$quota$;

set local role authenticated;
do $access$
declare
  a constant uuid := 'a1234567-89ab-4cde-8000-000000000001';
  b constant uuid := 'b1234567-89ab-4cde-8000-000000000002';
  host constant uuid := 'c1234567-89ab-4cde-8000-000000000003';
  contact constant uuid := 'd1234567-89ab-4cde-8000-000000000004';
  extra constant uuid := 'e1234567-89ab-4cde-8000-000000000005';
  group_id uuid;
  dm uuid;
  community_id uuid;
  previous_change timestamptz;
  session_a uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.save_profile('owner','Guest A');
  if (select handle from public.profiles where id=a) is distinct from 'guest_a123456789ab4cde' then
    raise exception 'client chose a guest handle';
  end if;
  perform public.touch();
  if not exists(select from public.presence where id=a) then raise exception 'missing own presence'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform public.save_profile('','Guest B');
  perform public.request_friend('guest_a123456789ab4cde');
  if exists(select from public.presence where id=a) then raise exception 'pending sees presence'; end if;
  perform set_config('request.jwt.claim.sub',host::text,true);
  begin
    perform public.save_profile('@GUEST_host','Host');
    raise exception 'reserved namespace accepted';
  exception when check_violation then null;
  end;
  perform public.save_profile('studio','Host');
  perform public.request_friend('guest_a123456789ab4cde');
  begin
    perform public.block_user(b);
    raise exception 'unrelated account targeted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',contact::text,true);
  perform public.save_profile('other','Contact');
  perform public.request_friend('guest_a123456789ab4cde');
  perform set_config('request.jwt.claim.sub',extra::text,true);
  perform public.save_profile('last','Extra');
  perform public.request_friend('guest_a123456789ab4cde');
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.answer_friend(b,true);
  perform public.answer_friend(host,true);
  perform public.answer_friend(contact,true);
  perform public.answer_friend(extra,true);
  if not exists(select from public.presence where id=b) then raise exception 'friend presence missing'; end if;
  dm:=public.open_dm(b);
  perform public.send_message(dm,'hi',gen_random_uuid());
  perform public.signal(dm,null,'hello',jsonb_build_object('type','hello','mode','voice','session',session_a));
  begin
    perform public.signal(dm,null,'hello',jsonb_build_object('type','hello','mode','live','session',session_a));
    raise exception 'guest presented a live';
  exception when insufficient_privilege then null;
  end;
  perform public.create_room('First','private');
  begin
    perform public.create_room('Second','private');
    raise exception 'second private admitted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_room('Club','community');
    raise exception 'guest community created';
  exception when insufficient_privilege then null;
  end;
  group_id:=public.create_room('Group','group');
  perform public.invite_member(group_id,'guest_b123456789ab4cde');
  perform public.invite_member(group_id,'studio');
  perform public.invite_member(group_id,'other');
  begin
    perform public.invite_member(group_id,'last');
    raise exception 'guest group exceeded four people';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.kick_member(group_id,b);
    raise exception 'guest used moderation';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',host::text,true);
  community_id:=public.create_room('Studio','community');
  perform public.invite_member(community_id,'guest_a123456789ab4cde');
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.answer_invite(community_id,true);
  perform public.send_message(community_id,'joined',gen_random_uuid());
  perform set_config('request.jwt.claim.sub',host::text,true);
  begin
    perform public.set_role(community_id,a,'mod');
    raise exception 'guest granted moderation';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if not exists(select from public.messages where room_id=dm and body='hi') then
    raise exception 'guest DM failed'; end if;
  perform public.answer_invite(group_id,true);
  perform public.remove_friend(a);
  perform set_config('request.jwt.claim.sub',a::text,true);
  select changed_at into previous_change from public.changes where user_id=a;
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform public.block_user(a);
  perform set_config('request.jwt.claim.sub',a::text,true);
  if not exists(select from public.changes where user_id=a and changed_at>previous_change)
    then raise exception 'non-friend in shared room did not receive change event'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if exists(select from public.presence where id=a) then raise exception 'blocked presence visible'; end if;
end;
$access$;
rollback;
