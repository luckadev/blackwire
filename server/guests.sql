-- Apply once after server/schema.sql, BEFORE enabling anonymous sign-ins.
-- The trigger counts only guest inserts. Non-guests skip it entirely.
begin;
create table bw.guest_days (
  day_utc date primary key,
  created_count integer not null check(created_count between 1 and 24)
);
alter table bw.guest_days enable row level security;
revoke all on table bw.guest_days from public,anon,authenticated;

create function bw.count_guest() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into bw.guest_days as d(day_utc,created_count)
    values((statement_timestamp() at time zone 'UTC')::date,1)
  on conflict(day_utc) do update set created_count=d.created_count+1
    where d.created_count<24;
  if not found then
    raise exception 'Guest capacity reached for this UTC day' using errcode='BW024';
  end if;
  return new;
end;
$$;
revoke all on function bw.count_guest() from public,anon,authenticated;
create trigger blackwire_guest_daily_limit
  before insert on auth.users for each row
  when (new.is_anonymous is true) execute function bw.count_guest();

-- Confirm a clean namespace before reserving it. Never rename existing users.
do $$
begin
  if exists(select from public.profiles where left(handle,6)='guest_') then
    raise exception 'Resolve preexisting guest_ handles before migration';
  end if;
end;
$$;
create function bw.is_guest(u uuid) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select is_anonymous from auth.users where id=u),true)
$$;
revoke all on function bw.is_guest(uuid) from public,anon,authenticated;

-- Preserve profile visibility for requests while limiting presence to friends.
create table public.presence (
  row_key uuid primary key default gen_random_uuid(),
  id uuid unique not null references public.profiles on delete cascade,
  last_seen timestamptz not null
);
alter table public.presence enable row level security;
revoke all on table public.presence from public,anon,authenticated;
grant select on public.presence to authenticated;
insert into public.presence(id,last_seen) select id,last_seen from public.profiles;
alter table public.profiles drop column last_seen;
create function bw.sees_presence(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select v=auth.uid() or bw.friends(auth.uid(),v)
$$;
revoke all on function bw.sees_presence(uuid) from public,anon,authenticated;
grant execute on function bw.sees_presence(uuid) to authenticated;
create policy friends_online on public.presence for select to authenticated using (bw.sees_presence(id));
alter publication supabase_realtime add table public.presence;

create or replace function bw.save_profile(p_handle text,p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('profile',10); h text;
begin
  h:=lower(regexp_replace(btrim(p_handle),'^@',''));
  if bw.is_guest(u) then
    h:='guest_'||left(replace(u::text,'-',''),16);
  elsif left(h,6)='guest_' then
    raise check_violation using message='Reserved handle';
  end if;
  insert into public.profiles(id,handle,display_name) values(u,h,btrim(p_name))
    on conflict(id) do update set handle=excluded.handle, display_name=excluded.display_name;
  insert into public.presence(id,last_seen) values(u,now())
    on conflict(id) do update set last_seen=now();
  perform bw.notify_user(u);
end;
$$;
create or replace function bw.touch() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('presence',6);
begin
  update public.presence set last_seen=now() where id=u and last_seen<now()-interval '30 seconds';
end;
$$;

create or replace function bw.actor(topic_id text, maximum int, seconds int default 60) returns uuid
language plpgsql set search_path = '' as $$
declare
  u uuid := auth.uid();
  t timestamptz := clock_timestamp();
begin
  if u is null or not exists (
    select from auth.users where id=u
      and deleted_at is null and coalesce(banned_until,'-infinity') <= t
  ) then raise insufficient_privilege using message='Login required'; end if;
  if bw.is_guest(u) then
    if topic_id='admin' then raise insufficient_privilege using message='Permanent account required'; end if;
    maximum:=least(maximum,case topic_id
      when 'request' then 3 when 'invite' then 6 when 'chat' then 20
      when 'media' then 180 when 'room' then 2 else maximum end);
  end if;
  insert into bw.limits as l values (u,topic_id,t,1)
  on conflict(actor,topic) do update set
    since=case when l.since<=t-make_interval(secs=>seconds) then t else l.since end,
    uses=case when l.since<=t-make_interval(secs=>seconds) then 1 else l.uses+1 end
  where l.uses<maximum or l.since<=t-make_interval(secs=>seconds);
  if not found then raise exception 'Rate limit reached' using errcode='P0001'; end if;
  return u;
end;
$$;

create or replace function bw.create_room(p_name text,p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('room',8); r uuid;
begin
  if p_kind not in ('private','group','community','music') then
    raise insufficient_privilege using message='Unsupported room type';
  end if;
  if bw.is_guest(u) and (p_kind not in ('private','group')
    or exists(select from public.rooms where owner=u and kind=p_kind)) then
    raise insufficient_privilege using message='Guest room limit reached';
  end if;
  if (select count(*) from public.rooms where owner=u and kind<>'dm')>=50 then
    raise exception 'Room limit reached';
  end if;
  insert into public.rooms(owner,name,kind) values(u,btrim(p_name),p_kind) returning id into r;
  insert into public.members(room_id,user_id,joined,role) values(r,u,true,'owner');
  perform bw.notify_user(u);
  return r;
end;
$$;

create or replace function bw.invite_member(p_room uuid,p_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('invite',20); v uuid;
begin
  select id into v from public.profiles where handle=lower(regexp_replace(btrim(p_handle),'^@',''));
  perform bw.lock_pair(u,v);
  if bw.lock_room(p_room)='dm' or coalesce(bw.access_role(p_room,u),'') not in ('owner','mod')
      or not bw.friends(u,v) then
    raise insufficient_privilege using message='Invite unavailable';
  end if;
  if exists(select from public.rooms where id=p_room and bw.is_guest(owner))
    and (select count(*) from public.members where room_id=p_room)>=4 then
    raise insufficient_privilege using message='Guest rooms allow four people including invitations';
  end if;
  if (select count(*) from public.members where room_id=p_room)>=32 then
    raise exception 'Room is full';
  end if;
  insert into public.members(room_id,user_id,invited_by) values(p_room,v,u) on conflict do nothing;
  if found then
    insert into public.audit(room_id,actor,target,action) values(p_room,u,v,'invite');
    perform bw.notify_user(v);
    perform bw.notify_user(u);
  end if;
end;
$$;

create or replace function bw.set_role(p_room uuid,p_user uuid,p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('admin',30);
begin
  if bw.lock_room(p_room)='dm' or bw.access_role(p_room,u) is distinct from 'owner'
      or p_role not in ('mod','member') or (p_role='mod' and bw.is_guest(p_user)) then
    raise insufficient_privilege using message='Owner required';
  end if;
  update public.members set role=p_role where room_id=p_room and user_id=p_user and joined and role<>'owner';
  if not found then raise insufficient_privilege using message='Cannot change role'; end if;
  delete from bw.participants where room_id=p_room and user_id=p_user and mode='live' and p_role='member';
  insert into public.audit(room_id,actor,target,action) values(p_room,u,p_user,p_role);
  perform bw.notify_room(p_room);
end;
$$;

create or replace function bw.signal(p_room uuid,p_to uuid,p_kind text,p_payload jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := bw.actor('media',240);
  k text;
  privilege text;
  s uuid := (p_payload->>'session')::uuid;
  m text := p_payload->>'mode';
  n bigint;
  deadline timestamptz := clock_timestamp()-interval '90 seconds';
begin
  if s is null or m is null or m not in ('voice','video','live','watch')
    or p_kind is null or p_kind is distinct from (p_payload->>'type')
    or (p_to is null)<>(p_kind in ('hello','bye'))
    or octet_length(p_payload::text)>32768
  then raise exception 'Invalid media envelope'; end if;
  k := bw.lock_room(p_room);
  privilege := bw.access_role(p_room,u);
  if privilege is null or (m='live' and bw.is_guest(u)) or (m='live' and k<>'dm' and privilege not in ('owner','mod')) then
    raise insufficient_privilege using message='Media access denied';
  end if;
  if p_kind='hello' then
    delete from bw.participants where room_id=p_room and renewed<=deadline;
    if (select count(*) from bw.participants where room_id=p_room and user_id<>u)>=4 then
      raise exception 'Call is full';
    end if;
    if m='live' and exists(select from bw.participants where room_id=p_room and mode='live' and user_id<>u) then
      raise exception 'This room already has a presenter';
    end if;
    insert into bw.participants(room_id,user_id,session_id,mode) values(p_room,u,s,m)
    on conflict(room_id,user_id) do update set session_id=s, mode=m, renewed=clock_timestamp();
  elsif p_kind='bye' then
    delete from bw.participants where room_id=p_room and user_id=u and session_id=s;
    if not found then return null; end if;
  else
    if p_to=u or bw.blocked(u,p_to) or bw.access_role(p_room,p_to) is null
       or not exists(select from bw.participants where room_id=p_room and user_id=u
          and session_id=s and mode=m and renewed>deadline)
       or not exists(select from bw.participants where room_id=p_room and user_id=p_to
          and session_id=(p_payload->>'target')::uuid and renewed>deadline and (
            (m in ('voice','video') and mode in ('voice','video'))
            or (m='watch' and mode='live') or (m='live' and mode='watch')))
    then raise insufficient_privilege using message='Peer unavailable'; end if;
  end if;
  insert into public.signals(room_id,sender,recipient,kind,payload)
    values(p_room,u,p_to,p_kind,p_payload) returning id into n;
  return n;
end;
$$;

create or replace function bw.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('contacts',30);
begin
  perform bw.lock_pair(u,p_user);
  if exists(select from public.blocks where owner=u and target=p_user) then return; end if;
  if not exists(select from public.friends where (sender=u and recipient=p_user)
      or (sender=p_user and recipient=u))
    and not exists(select from public.members mine join public.members peer using(room_id)
      join public.rooms room on room.id=mine.room_id
      where mine.user_id=u and peer.user_id=p_user and mine.joined and peer.joined and room.kind<>'dm')
  then raise insufficient_privilege using message='Contact unavailable'; end if;
  insert into public.blocks(owner,target) values(u,p_user) on conflict do nothing;
  delete from public.friends where (sender=u and recipient=p_user) or (sender=p_user and recipient=u);
  perform bw.notify_user(p_user);
  delete from public.members where not joined and
    ((invited_by=u and user_id=p_user) or (invited_by=p_user and user_id=u));
  delete from bw.participants where room_id in (select room_id from bw.pairs
    where a=least(u,p_user) and b=greatest(u,p_user));
  perform bw.notify_user(u);
end;
$$;

commit;
