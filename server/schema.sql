-- BLACKWIRE. Single initial migration for an empty Supabase project.
-- Keep bw outside PostgREST exposed schemas. No client writes to tables.
begin;
create schema bw;
revoke all on schema bw from public, anon, authenticated;
grant usage on schema bw to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (length(display_name) between 1 and 48 and display_name !~ '[[:cntrl:]]'),
  last_seen timestamptz not null default now()
);

create table public.friends (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.profiles on delete cascade,
  recipient uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  check (sender <> recipient)
);
create unique index one_pair on public.friends(least(sender,recipient),greatest(sender,recipient));
create index outgoing on public.friends(sender);
create index incoming on public.friends(recipient);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles on delete cascade,
  target uuid not null references public.profiles on delete cascade,
  unique (owner,target),
  check (owner<>target)
);
create index block_target on public.blocks(target);

create table public.changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles on delete cascade,
  changed_at timestamptz not null default clock_timestamp()
);

create table bw.limits (
  actor uuid references auth.users on delete cascade,
  topic text not null,
  since timestamptz not null,
  uses integer not null,
  primary key(actor,topic)
);
alter table bw.limits enable row level security;

-- Atomic per-user limits. Invalid transactions roll back their counters.
create function bw.actor(topic_id text, maximum int, seconds int default 60) returns uuid
language plpgsql set search_path = '' as $$
declare
  u uuid := auth.uid();
  t timestamptz := clock_timestamp();
begin
  if u is null or not exists (
    select from auth.users where id=u and not coalesce(is_anonymous,false)
      and deleted_at is null and coalesce(banned_until,'-infinity') <= t
  ) then raise insufficient_privilege using message='Login required'; end if;
  insert into bw.limits as l values (u,topic_id,t,1)
  on conflict(actor,topic) do update set
    since=case when l.since<=t-make_interval(secs=>seconds) then t else l.since end,
    uses=case when l.since<=t-make_interval(secs=>seconds) then 1 else l.uses+1 end
  where l.uses<maximum or l.since<=t-make_interval(secs=>seconds);
  if not found then raise exception 'Rate limit reached' using errcode='P0001'; end if;
  return u;
end;
$$;

create function bw.notify_user(u uuid) returns void language sql set search_path = '' as $$
  insert into public.changes(user_id) values(u)
  on conflict(user_id) do update set changed_at=clock_timestamp()
$$;

create function bw.blocked(a uuid,b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists(select from public.blocks where (owner=a and target=b) or (owner=b and target=a))
$$;
create function bw.friends(a uuid,b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists(select from public.friends where accepted and
    ((sender=a and recipient=b) or (sender=b and recipient=a))) and not bw.blocked(a,b)
$$;
create function bw.lock_pair(a uuid,b uuid) returns void language plpgsql set search_path = '' as $$
begin
  if b is null or b=a then raise insufficient_privilege using message='Contact unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(a,b)::text || greatest(a,b)::text,0));
end;
$$;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles on delete cascade,
  name text not null check(length(name) between 1 and 64 and name !~ '[[:cntrl:]]'),
  kind text not null check(kind in ('dm','private','group','community','music')),
  created_at timestamptz not null default now()
);
create index room_owner on public.rooms(owner);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  invited_by uuid references public.profiles on delete set null,
  joined boolean not null default false,
  role text not null default 'member' check(role in ('owner','mod','member')),
  unique(room_id,user_id)
);
create index invited on public.members(invited_by) where invited_by is not null;
create index room_directory on public.members(user_id,room_id);

create table bw.pairs (
  a uuid references public.profiles on delete cascade,
  b uuid references public.profiles on delete cascade,
  room_id uuid not null unique references public.rooms on delete cascade,
  primary key(a,b),
  check(a<b)
);
alter table bw.pairs enable row level security;
create index dm_second on bw.pairs(b);

create table public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  author uuid not null references public.profiles on delete cascade,
  body text not null check(length(body) between 1 and 4000 and body ~ '[^[:space:]]'),
  kind text not null check(kind in ('text','youtube','spotify')),
  nonce uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(author,nonce),
  check(case kind
   when 'youtube' then body ~ '^https://www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}$'
   when 'spotify' then body ~ '^https://open[.]spotify[.]com/(track|artist|album|playlist)/[A-Za-z0-9]{22}$'
   else true end)
);
create index room_history on public.messages(room_id,id desc);

create table public.audit (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  actor uuid not null,
  target uuid not null,
  action text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index audit_trail on public.audit(room_id,id desc);

-- A DM is inaccessible as soon as either side revokes the friendship.
create function bw.access_role(r uuid,u uuid) returns text language sql stable set search_path = '' as $$
  select m.role from public.members m join public.rooms t on t.id=m.room_id
  where m.room_id=r and m.user_id=u and m.joined
    and (t.kind<>'dm' or exists(select from bw.pairs d
       where d.room_id=r and u in (d.a,d.b) and bw.friends(d.a,d.b)))
$$;
create function bw.notify_room(r uuid) returns void language sql set search_path = '' as $$
  insert into public.changes(user_id)
    select user_id from public.members where room_id=r order by user_id
  on conflict(user_id) do update set changed_at=clock_timestamp()
$$;

create function bw.lock_room(r uuid) returns text language plpgsql set search_path = '' as $$
declare k text;
begin
  select kind into k from public.rooms where id=r for update;
  if not found then raise insufficient_privilege using message='Room unavailable'; end if;
  return k;
end;
$$;


create table bw.participants (
  room_id uuid,
  user_id uuid,
  session_id uuid not null,
  mode text not null check(mode in ('voice','video','live','watch')),
  renewed timestamptz not null default clock_timestamp(),
  primary key(room_id,user_id),
  foreign key(room_id,user_id) references public.members(room_id,user_id) on delete cascade
);
alter table bw.participants enable row level security;
create index participant_ttl on bw.participants(renewed);
create table public.signals (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  sender uuid not null references public.profiles on delete cascade,
  recipient uuid references public.profiles on delete cascade,
  kind text not null check(kind in ('hello','bye','welcome','description','candidate')),
  payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=32768),
  created_at timestamptz not null default clock_timestamp(),
  check ((recipient is null)=(kind in ('hello','bye')) and sender is distinct from recipient)
);
create index signal_ttl on public.signals(created_at);
create index signal_room on public.signals(room_id,id);
create index signal_from on public.signals(sender);
create index signal_to on public.signals(recipient);

-- No application access after 90 seconds. The scheduled job deletes expired rows.
create function bw.expire() returns void language plpgsql set search_path = '' as $$
begin
  delete from public.signals where created_at<=now()-interval '90 seconds';
  delete from bw.participants where renewed<=now()-interval '90 seconds';
end;
$$;

create function bw.save_profile(p_handle text,p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('profile',10);
begin
  insert into public.profiles(id,handle,display_name)
  values(u,lower(regexp_replace(btrim(p_handle),'^@','')),btrim(p_name))
  on conflict(id) do update set handle=excluded.handle, display_name=excluded.display_name,
    last_seen=now();
  perform bw.notify_user(u);
end;
$$;
create function public.save_profile(p_handle text,p_name text) returns void
language sql security invoker set search_path = '' as $$
  select bw.save_profile(p_handle,p_name)
$$;
revoke all on function public.save_profile(text,text) from public,anon,authenticated;
grant execute on function public.save_profile(text,text) to authenticated;

create function bw.touch() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('presence',6);
begin
  update public.profiles set last_seen=now() where id=u;
end;
$$;
create function public.touch() returns void
language sql security invoker set search_path = '' as $$
  select bw.touch()
$$;
revoke all on function public.touch() from public,anon,authenticated;
grant execute on function public.touch() to authenticated;

create function bw.request_friend(p_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('request',10); v uuid;
begin
  select id into v from public.profiles where handle=lower(regexp_replace(btrim(p_handle),'^@',''));
  perform bw.lock_pair(u,v);
  if bw.blocked(u,v) then raise insufficient_privilege using message='Contact unavailable'; end if;
  insert into public.friends(sender,recipient) values(u,v) on conflict do nothing;
  if found then perform bw.notify_user(v); perform bw.notify_user(u); end if;
end;
$$;
create function public.request_friend(p_handle text) returns void
language sql security invoker set search_path = '' as $$
  select bw.request_friend(p_handle)
$$;
revoke all on function public.request_friend(text) from public,anon,authenticated;
grant execute on function public.request_friend(text) to authenticated;

create function bw.answer_friend(p_sender uuid,p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('contacts',30);
begin
  perform bw.lock_pair(u,p_sender);
  if p_accept and not bw.blocked(u,p_sender) then
    update public.friends set accepted=true where sender=p_sender and recipient=u and not accepted;
  else
    delete from public.friends where sender=p_sender and recipient=u and not accepted;
  end if;
  if not found then raise insufficient_privilege using message='Request unavailable'; end if;
  perform bw.notify_user(p_sender);
  perform bw.notify_user(u);
end;
$$;
create function public.answer_friend(p_sender uuid,p_accept boolean) returns void
language sql security invoker set search_path = '' as $$
  select bw.answer_friend(p_sender,p_accept)
$$;
revoke all on function public.answer_friend(uuid,boolean) from public,anon,authenticated;
grant execute on function public.answer_friend(uuid,boolean) to authenticated;

create function bw.open_dm(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('dm',40); r uuid;
begin
  perform bw.lock_pair(u,p_user);
  if not bw.friends(u,p_user) then raise insufficient_privilege using message='Friends only'; end if;
  select room_id into r from bw.pairs where a=least(u,p_user) and b=greatest(u,p_user);
  if r is null then
    insert into public.rooms(owner,name,kind) values(u,'Direct','dm') returning id into r;
    insert into bw.pairs values(least(u,p_user),greatest(u,p_user),r);
    insert into public.members(room_id,user_id,joined,role) values(r,u,true,'owner'),(r,p_user,true,'member');
    perform bw.notify_room(r);
  end if;
  return r;
end;
$$;
create function public.open_dm(p_user uuid) returns uuid
language sql security invoker set search_path = '' as $$
  select bw.open_dm(p_user)
$$;
revoke all on function public.open_dm(uuid) from public,anon,authenticated;
grant execute on function public.open_dm(uuid) to authenticated;

create function bw.create_room(p_name text,p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('room',8); r uuid;
begin
  if p_kind not in ('private','group','community','music') then
    raise insufficient_privilege using message='Unsupported room type';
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
create function public.create_room(p_name text,p_kind text) returns uuid
language sql security invoker set search_path = '' as $$
  select bw.create_room(p_name,p_kind)
$$;
revoke all on function public.create_room(text,text) from public,anon,authenticated;
grant execute on function public.create_room(text,text) to authenticated;

create function bw.invite_member(p_room uuid,p_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('invite',20); v uuid;
begin
  select id into v from public.profiles where handle=lower(regexp_replace(btrim(p_handle),'^@',''));
  perform bw.lock_pair(u,v);
  if bw.lock_room(p_room)='dm' or coalesce(bw.access_role(p_room,u),'') not in ('owner','mod')
      or not bw.friends(u,v) then
    raise insufficient_privilege using message='Invite unavailable';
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
create function public.invite_member(p_room uuid,p_handle text) returns void
language sql security invoker set search_path = '' as $$
  select bw.invite_member(p_room,p_handle)
$$;
revoke all on function public.invite_member(uuid,text) from public,anon,authenticated;
grant execute on function public.invite_member(uuid,text) to authenticated;

create function bw.answer_invite(p_room uuid,p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('members',30);
begin
  perform bw.lock_room(p_room);
  if p_accept then
    update public.members set joined=true where room_id=p_room and user_id=u and not joined
      and bw.friends(u,invited_by) and bw.access_role(p_room,invited_by) in ('owner','mod');
  else
    delete from public.members where room_id=p_room and user_id=u and not joined;
  end if;
  if not found then raise insufficient_privilege using message='Invite unavailable'; end if;
  perform bw.notify_room(p_room);
  if not p_accept then perform bw.notify_user(u); end if;
end;
$$;
create function public.answer_invite(p_room uuid,p_accept boolean) returns void
language sql security invoker set search_path = '' as $$
  select bw.answer_invite(p_room,p_accept)
$$;
revoke all on function public.answer_invite(uuid,boolean) from public,anon,authenticated;
grant execute on function public.answer_invite(uuid,boolean) to authenticated;

create function bw.leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('members',30);
begin
  if bw.lock_room(p_room)='dm' or bw.access_role(p_room,u)='owner' then
    raise insufficient_privilege using message='Cannot leave this room';
  end if;
  delete from public.members where room_id=p_room and user_id=u;
  if not found then raise insufficient_privilege using message='Membership required'; end if;
  perform bw.notify_room(p_room);
  perform bw.notify_user(u);
end;
$$;
create function public.leave_room(p_room uuid) returns void
language sql security invoker set search_path = '' as $$
  select bw.leave_room(p_room)
$$;
revoke all on function public.leave_room(uuid) from public,anon,authenticated;
grant execute on function public.leave_room(uuid) to authenticated;

create function bw.kick_member(p_room uuid,p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('admin',30); actor_role text;
begin
  if bw.lock_room(p_room)='dm' then raise insufficient_privilege; end if;
  actor_role:=bw.access_role(p_room,u);
  delete from public.members where room_id=p_room and user_id=p_user and role<>'owner'
    and (actor_role='owner' or (actor_role='mod' and role='member'));
  if not found then raise insufficient_privilege using message='Cannot remove member'; end if;
  insert into public.audit(room_id,actor,target,action) values(p_room,u,p_user,'kick');
  perform bw.notify_room(p_room);
  perform bw.notify_user(p_user);
end;
$$;
create function public.kick_member(p_room uuid,p_user uuid) returns void
language sql security invoker set search_path = '' as $$
  select bw.kick_member(p_room,p_user)
$$;
revoke all on function public.kick_member(uuid,uuid) from public,anon,authenticated;
grant execute on function public.kick_member(uuid,uuid) to authenticated;

create function bw.set_role(p_room uuid,p_user uuid,p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('admin',30);
begin
  if bw.lock_room(p_room)='dm' or bw.access_role(p_room,u) is distinct from 'owner'
      or p_role not in ('mod','member') then
    raise insufficient_privilege using message='Owner required';
  end if;
  update public.members set role=p_role where room_id=p_room and user_id=p_user and joined and role<>'owner';
  if not found then raise insufficient_privilege using message='Cannot change role'; end if;
  delete from bw.participants where room_id=p_room and user_id=p_user and mode='live' and p_role='member';
  insert into public.audit(room_id,actor,target,action) values(p_room,u,p_user,p_role);
  perform bw.notify_room(p_room);
end;
$$;
create function public.set_role(p_room uuid,p_user uuid,p_role text) returns void
language sql security invoker set search_path = '' as $$
  select bw.set_role(p_room,p_user,p_role)
$$;
revoke all on function public.set_role(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.set_role(uuid,uuid,text) to authenticated;

create function bw.send_message(p_room uuid,p_body text,p_nonce uuid,p_kind text default 'text') returns bigint
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('chat',60); m bigint;
begin
  perform bw.lock_room(p_room);
  if bw.access_role(p_room,u) is null then raise insufficient_privilege using message='Join first'; end if;
  insert into public.messages(room_id,author,nonce,kind,body) values(p_room,u,p_nonce,p_kind,p_body)
    on conflict(author,nonce) do nothing returning id into m;
  if not found then
    select id into m from public.messages where author=u and nonce=p_nonce
      and room_id=p_room and kind=p_kind and body=p_body;
    if not found then raise exception 'Nonce reused with different payload'; end if;
  end if;
  return m;
end;
$$;
create function public.send_message(p_room uuid,p_body text,p_nonce uuid,p_kind text default 'text') returns bigint
language sql security invoker set search_path = '' as $$
  select bw.send_message(p_room,p_body,p_nonce,p_kind)
$$;
revoke all on function public.send_message(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.send_message(uuid,text,uuid,text) to authenticated;


create function bw.remove_friend(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('contacts',30);
begin
  perform bw.lock_pair(u,p_user);

  delete from public.friends where (sender=u and recipient=p_user) or (sender=p_user and recipient=u);
  if found then perform bw.notify_user(p_user); end if;
  delete from public.members where not joined and
    ((invited_by=u and user_id=p_user) or (invited_by=p_user and user_id=u));
  delete from bw.participants where room_id in (select room_id from bw.pairs
    where a=least(u,p_user) and b=greatest(u,p_user));
  perform bw.notify_user(u);
end;
$$;
create function public.remove_friend(p_user uuid) returns void
language sql security invoker set search_path = '' as $$
  select bw.remove_friend(p_user)
$$;
revoke all on function public.remove_friend(uuid) from public,anon,authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;

create function bw.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('contacts',30);
begin
  perform bw.lock_pair(u,p_user);
  if not exists(select from public.profiles where id=p_user) then raise insufficient_privilege; end if;
  insert into public.blocks(owner,target) values(u,p_user) on conflict do nothing;
  delete from public.friends where (sender=u and recipient=p_user) or (sender=p_user and recipient=u);
  if found then perform bw.notify_user(p_user); end if;
  delete from public.members where not joined and
    ((invited_by=u and user_id=p_user) or (invited_by=p_user and user_id=u));
  delete from bw.participants where room_id in (select room_id from bw.pairs
    where a=least(u,p_user) and b=greatest(u,p_user));
  perform bw.notify_user(u);
end;
$$;
create function public.block_user(p_user uuid) returns void
language sql security invoker set search_path = '' as $$
  select bw.block_user(p_user)
$$;
revoke all on function public.block_user(uuid) from public,anon,authenticated;
grant execute on function public.block_user(uuid) to authenticated;

create function bw.unblock_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := bw.actor('contacts',30);
begin
  perform bw.lock_pair(u,p_user);

  delete from public.blocks where owner=u and target=p_user;
  perform bw.notify_user(u);
end;
$$;
create function public.unblock_user(p_user uuid) returns void
language sql security invoker set search_path = '' as $$
  select bw.unblock_user(p_user)
$$;
revoke all on function public.unblock_user(uuid) from public,anon,authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;


create function bw.signal(p_room uuid,p_to uuid,p_kind text,p_payload jsonb) returns bigint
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
  if privilege is null or (m='live' and k<>'dm' and privilege not in ('owner','mod')) then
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
create function public.signal(p_room uuid,p_to uuid,p_kind text,p_payload jsonb) returns bigint
language sql security invoker set search_path = '' as $$
  select bw.signal(p_room,p_to,p_kind,p_payload)
$$;
revoke all on function public.signal(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.signal(uuid,uuid,text,jsonb) to authenticated;


-- Policy helpers only accept a resource ID. The principal comes from the JWT.
create function bw.can_see_person(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as u)
  select u=v or (not bw.blocked(u,v) and (
    exists(select from public.friends where (sender=u and recipient=v) or (sender=v and recipient=u))
    or exists(select from public.members mine join public.members peer using(room_id)
      join public.rooms r on r.id=mine.room_id
      where mine.user_id=u and peer.user_id=v and r.kind<>'dm'
       and ((mine.joined and peer.joined) or mine.invited_by=v or peer.invited_by=u))
  )) from me
$$;

create function bw.in_room(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select bw.access_role(r,auth.uid()) is not null
$$;

create function bw.manager(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select bw.access_role(r,auth.uid()) in ('owner','mod')
$$;

create function bw.invited(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select from public.members where room_id=r and user_id=auth.uid() and not joined)
$$;

create function bw.allowed(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not bw.blocked(auth.uid(),v)
$$;

create function bw.active_signal(r uuid,s text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select from bw.participants where room_id=r and user_id=auth.uid()
    and session_id::text=s and renewed>now()-interval '90 seconds')
$$;

-- Revoke before commit, including any grants inherited from older project defaults.
revoke all on all functions in schema bw from public,anon,authenticated;
revoke all on all tables in schema bw from public,anon,authenticated;
grant execute on function bw.remove_friend(uuid) to authenticated;
grant execute on function bw.block_user(uuid) to authenticated;
grant execute on function bw.unblock_user(uuid) to authenticated;
grant execute on function bw.save_profile(text,text) to authenticated;
grant execute on function bw.touch() to authenticated;
grant execute on function bw.request_friend(text) to authenticated;
grant execute on function bw.answer_friend(uuid,boolean) to authenticated;
grant execute on function bw.open_dm(uuid) to authenticated;
grant execute on function bw.create_room(text,text) to authenticated;
grant execute on function bw.invite_member(uuid,text) to authenticated;
grant execute on function bw.answer_invite(uuid,boolean) to authenticated;
grant execute on function bw.leave_room(uuid) to authenticated;
grant execute on function bw.kick_member(uuid,uuid) to authenticated;
grant execute on function bw.set_role(uuid,uuid,text) to authenticated;
grant execute on function bw.send_message(uuid,text,uuid,text) to authenticated;
grant execute on function bw.signal(uuid,uuid,text,jsonb) to authenticated;
grant execute on function bw.can_see_person(uuid), bw.in_room(uuid), bw.manager(uuid),
  bw.invited(uuid), bw.allowed(uuid), bw.active_signal(uuid,text) to authenticated;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public,anon,authenticated;
grant select on table public.profiles to authenticated;
create policy read_profiles on public.profiles for select to authenticated using (
  bw.can_see_person(id)
);

alter table public.friends enable row level security;
revoke all on table public.friends from public,anon,authenticated;
grant select on table public.friends to authenticated;
create policy read_friends on public.friends for select to authenticated using (
  (select auth.uid()) in (sender,recipient)
);

alter table public.blocks enable row level security;
revoke all on table public.blocks from public,anon,authenticated;
grant select on table public.blocks to authenticated;
create policy read_blocks on public.blocks for select to authenticated using (
  owner=(select auth.uid())
);

alter table public.changes enable row level security;
revoke all on table public.changes from public,anon,authenticated;
grant select on table public.changes to authenticated;
create policy read_changes on public.changes for select to authenticated using (
  user_id=(select auth.uid())
);

alter table public.rooms enable row level security;
revoke all on table public.rooms from public,anon,authenticated;
grant select on table public.rooms to authenticated;
create policy read_rooms on public.rooms for select to authenticated using (
  bw.in_room(id) or bw.invited(id)
);

alter table public.members enable row level security;
revoke all on table public.members from public,anon,authenticated;
grant select on table public.members to authenticated;
create policy read_members on public.members for select to authenticated using (
  (user_id=(select auth.uid()) and not joined)
  or (bw.in_room(room_id) and (joined or bw.manager(room_id)))
);

alter table public.messages enable row level security;
revoke all on table public.messages from public,anon,authenticated;
grant select on table public.messages to authenticated;
create policy read_messages on public.messages for select to authenticated using (
  bw.in_room(room_id) and bw.allowed(author)
);

alter table public.audit enable row level security;
revoke all on table public.audit from public,anon,authenticated;
grant select on table public.audit to authenticated;
create policy read_audit on public.audit for select to authenticated using (
  bw.manager(room_id)
);

alter table public.signals enable row level security;
revoke all on table public.signals from public,anon,authenticated;
grant select on table public.signals to authenticated;
create policy read_signals on public.signals for select to authenticated using (
  created_at>now()-interval '90 seconds' and bw.in_room(room_id)
  and bw.allowed(sender) and (recipient is null or
    (recipient=(select auth.uid()) and bw.active_signal(room_id,payload->>'target')))
);

-- Use default replica identities, never FULL. DELETE cannot be checked by
-- Realtime RLS. Sensitive relationships have opaque surrogate primary keys.
alter publication supabase_realtime add table public.profiles, public.friends, public.blocks,
  public.rooms, public.members, public.messages, public.signals, public.changes;

create extension if not exists pg_cron;
select cron.schedule('blackwire-expire-signals','* * * * *','select bw.expire()');
commit;
