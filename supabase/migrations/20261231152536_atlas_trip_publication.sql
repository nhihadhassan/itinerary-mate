begin;

create table atlas.publication_default (
  owner_id text primary key references atlas.library(subject) on delete cascade,
  past_public boolean not null default false
);
create table atlas.publication (
  owner_id text not null references atlas.library(subject) on delete cascade,
  trip_id text not null,
  visibility text not null check (visibility in ('private','friends','public')),
  secret uuid unique,
  join_code uuid unique,
  primary key (owner_id, trip_id),
  check ((secret is null and join_code is null) or visibility = 'friends')
);
create table atlas.publication_friend (
  owner_id text not null,
  trip_id text not null,
  subject text not null check (subject ~ '^user_[A-Za-z0-9]{1,80}$'),
  display_name text not null default 'Atlas traveller',
  primary key (owner_id, trip_id, subject),
  foreign key (owner_id, trip_id) references atlas.publication on delete cascade
);
create table atlas.trip_activity (
  id bigint generated always as identity primary key,
  owner_id text not null references atlas.library(subject) on delete cascade,
  trip_id text not null,
  actor text not null,
  display_name text not null,
  happened_at timestamptz not null default now(),
  before_entry jsonb,
  after_entry jsonb
);
create index trip_activity_lookup on atlas.trip_activity(owner_id,trip_id,id desc);
alter table atlas.trip_activity enable row level security;
revoke all on atlas.trip_activity from public,anon,authenticated,service_role;
alter table atlas.publication_default enable row level security;
alter table atlas.publication enable row level security;
alter table atlas.publication_friend enable row level security;
revoke all on atlas.publication_default, atlas.publication, atlas.publication_friend from public,anon,authenticated,service_role;

-- Guest bodies use only the itinerary fields. Personal overview, photos, tickets
-- and account identifiers are outside the guest contract.
create function atlas.guest_body(t jsonb) returns jsonb
language sql immutable security invoker set search_path='' as $$
 select coalesce((select jsonb_object_agg(key,value) from jsonb_each(t)
   where key = any(array['id','title','country','style','season','zone','stops','ideas','date','pace','interests','items','photo','source','dayOrigins','dayStarts','journeyEstimates','mapPaths','tourMap'])), '{}'::jsonb)
   || case when t ? 'travellers' then jsonb_build_object('travellers',
   coalesce((select jsonb_agg(jsonb_build_object('id','guest-'||i,'name',x->>'name') order by i)
     from jsonb_array_elements(t->'travellers') with ordinality a(x,i)), '[]'::jsonb)) else '{}'::jsonb end
$$;

create function atlas.trip_publication_rows()
returns table(owner_id text, trip_id text, body jsonb, slug text, visibility text, secret uuid)
language sql stable security invoker set search_path='' as $$
  select l.subject, t->>'id', t,
    regexp_replace(lower(coalesce(nullif(t->>'country',''),t->>'title','trip')), '[^a-z0-9]', '', 'g')
      || left(t->>'date',4),
    coalesce(p.visibility, case when coalesce(d.past_public,false) and nullif(t->>'date','') is not null
      and (now() at time zone (t->>'zone'))::date > (t->>'date')::date
        + coalesce((select sum((s->>'nights')::integer)::integer from jsonb_array_elements(t->'stops') s),0)
      then 'public' else 'private' end), p.secret
  from atlas.library l cross join lateral jsonb_array_elements(l.snapshot->'trips') t
  left join atlas.publication_default d on d.owner_id=l.subject
  left join atlas.publication p on p.owner_id=l.subject and p.trip_id=t->>'id'
  where not (t ? 'deleted') and exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=l.subject)
$$;

create function atlas.publication_manage(actor text, cmd text, args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  id text := args->>'tripId';
  mode text := args->>'visibility';
  friend text := args->>'subject';
  existing record;
begin
  if actor is null or actor !~ '^user_[A-Za-z0-9]{1,80}$' or id is null then
    raise exception 'Invalid request' using errcode='42501';
  end if;
  -- Serialize publication changes with the owner's sync writes.
  perform 1 from atlas.library where subject=actor for update;
  select * into existing from atlas.trip_publication_rows() r where r.owner_id=actor and r.trip_id=id;
  if not found then raise exception 'Trip must be synced' using errcode='42501'; end if;
  if cmd='visibility' then
    if mode is null or mode not in ('private','friends','public') then raise exception 'Invalid visibility'; end if;
    insert into atlas.publication(owner_id,trip_id,visibility,secret,join_code)
      values(actor,id,mode,case when mode='friends' then gen_random_uuid() end,case when mode='friends' then gen_random_uuid() end)
      on conflict(owner_id,trip_id) do update set visibility=excluded.visibility,
      secret=case when excluded.visibility='friends' and atlas.publication.visibility='friends'
        then atlas.publication.secret else excluded.secret end,
      join_code=case when excluded.visibility='friends' and atlas.publication.visibility='friends' then atlas.publication.join_code else excluded.join_code end;
    if mode <> 'friends' then delete from atlas.publication_friend where owner_id=actor and trip_id=id; end if;
  elsif cmd in ('rotate','disable_link','rotate_join','disable_join','revoke') then
    if existing.visibility <> 'friends' then raise exception 'Select friends first'; end if;
    if cmd in ('rotate','disable_link') then
      update atlas.publication set secret=case when cmd='rotate' then gen_random_uuid() end
      where owner_id=actor and trip_id=id;
    elsif cmd in ('rotate_join','disable_join') then
      update atlas.publication set join_code=case when cmd='rotate_join' then gen_random_uuid() end where owner_id=actor and trip_id=id;
    else
      if friend is null or friend !~ '^user_[A-Za-z0-9]{1,80}$' or friend=actor then raise exception 'Invalid Atlas ID'; end if;
      delete from atlas.publication_friend where owner_id=actor and trip_id=id and subject=friend;
    end if;
  elsif cmd = 'activity' then
    return coalesce((select jsonb_agg(to_jsonb(a) order by a.id desc) from (
      select a.id,a.actor,a.display_name,a.happened_at,a.before_entry,a.after_entry from atlas.trip_activity a
      where a.owner_id=existing.owner_id and a.trip_id=existing.trip_id order by a.id desc limit 200
    ) a),'[]'::jsonb);
  elsif cmd <> 'settings' then raise exception 'Invalid command';
  end if;
  select * into existing from atlas.trip_publication_rows() r where r.owner_id=actor and r.trip_id=id;
  return jsonb_build_object('visibility',existing.visibility,'secret',existing.secret,
    'joinCode',(select join_code from atlas.publication where owner_id=actor and trip_id=id),
    'friends',coalesce((select jsonb_agg(jsonb_build_object('subject',subject,'name',display_name) order by display_name) from atlas.publication_friend
       where owner_id=actor and trip_id=id),'[]'::jsonb));
end $$;

create function atlas.publication_read(actor text, cmd text, args jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
  key text:=args->>'key';
  result jsonb;
  matches integer;
begin
  if cmd='public_list' then
    select coalesce(jsonb_agg(card order by card->>'date' desc, card->>'title'), '[]'::jsonb) into result
    from (select jsonb_build_object('id',r.trip_id,'title',r.body->>'title','country',r.body->>'country',
      'date',r.body->>'date','stops',r.body->'stops') card
      from atlas.trip_publication_rows() r where r.visibility='public'
      order by r.body->>'date' desc limit 100) rows;
  elsif cmd='trip' and key is not null and length(key)<=200 then
    select count(*), (jsonb_agg(atlas.guest_body(r.body)))->0 into matches,result
    from atlas.trip_publication_rows() r
    where
      (r.visibility='public' and (r.trip_id=key or r.slug=key or r.slug||'-'||r.trip_id=key))
      or (r.visibility='friends' and (
        r.secret::text=key or (r.trip_id=key and actor is not null and
        exists(select 1 from atlas.publication_friend f where f.owner_id=r.owner_id and f.trip_id=r.trip_id and f.subject=actor))
      ));
    if matches<>1 then result:=null; end if;
  else raise exception 'Invalid command';
  end if;
  return coalesce(result,'null'::jsonb);
end $$;

create function atlas.publication_collaborate(actor text, cmd text, args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  key text:=args->>'key';
  target record;
  lib atlas.library;
  t jsonb;
  entry_id text:=args->>'entryId';
  old_entry jsonb;
  new_entry jsonb;
  patch jsonb:=args->'entry';
  updated jsonb;
begin
  if actor is null or actor !~ '^user_[A-Za-z0-9]{1,80}$' then raise exception 'Sign in' using errcode='42501'; end if;
  if cmd='joined' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',r.trip_id,'title',r.body->>'title','country',r.body->>'country','date',r.body->>'date','stops',r.body->'stops'))
      from atlas.trip_publication_rows() r join atlas.publication_friend f using(owner_id,trip_id)
      where r.visibility='friends' and f.subject=actor),'[]'::jsonb);
  end if;
  if key is null then raise exception 'Invalid trip'; end if;
  if cmd='join' then
    select r.owner_id,r.trip_id into target from atlas.trip_publication_rows() r
      join atlas.publication p using (owner_id,trip_id)
      where r.visibility='friends' and p.join_code::text=key;
    if not found then raise exception 'Invitation unavailable' using errcode='42501'; end if;
    select * into lib from atlas.library where subject=target.owner_id for update;
    if not exists(select 1 from atlas.publication p where p.owner_id=target.owner_id and p.trip_id=target.trip_id and p.visibility='friends' and p.join_code::text=key) then
      raise exception 'Invitation unavailable' using errcode='42501';
    end if;
    if not exists(select 1 from atlas.trip_publication_rows() r where r.owner_id=target.owner_id and r.trip_id=target.trip_id and r.visibility='friends') then
      raise exception 'Trip unavailable' using errcode='42501';
    end if;
    if actor<>target.owner_id then
      insert into atlas.publication_friend(owner_id,trip_id,subject,display_name)
      values(target.owner_id,target.trip_id,actor,coalesce(nullif(left(trim(args->>'name'),100),''),'Atlas traveller'))
      on conflict(owner_id,trip_id,subject) do nothing;
    end if;
    return jsonb_build_object('tripId',target.trip_id);
  end if;
  select r.owner_id,r.trip_id,f.display_name into target from atlas.trip_publication_rows() r
    join atlas.publication_friend f using(owner_id,trip_id)
    where r.visibility='friends' and r.trip_id=key and f.subject=actor;
  if not found then
    if cmd='member' then return 'false'::jsonb; end if;
    raise exception 'Not a trip member' using errcode='42501';
  end if;
  if cmd='member' then return 'true'::jsonb; end if;
  if cmd <> 'edit' or entry_id is null or entry_id !~ '^[A-Za-z0-9_-]{1,120}$' then raise exception 'Invalid edit'; end if;
  select * into lib from atlas.library where subject=target.owner_id for update;
  if not exists(select 1 from atlas.publication p join atlas.publication_friend f using(owner_id,trip_id)
    where p.owner_id=target.owner_id and p.trip_id=target.trip_id and p.visibility='friends' and f.subject=actor) then
    raise exception 'Not a trip member' using errcode='42501';
  end if;
  select x into t from jsonb_array_elements(lib.snapshot->'trips') x where x->>'id'=target.trip_id and not x?'deleted';
  if not found then raise exception 'Trip unavailable' using errcode='42501'; end if;
  select x into old_entry from jsonb_array_elements(t->'items') x where x->>'id'=entry_id;
  if coalesce(old_entry,'null'::jsonb) is distinct from coalesce(args->'before','null'::jsonb) then
    return jsonb_build_object('accepted',false,'trip',atlas.guest_body(t));
  end if;
  if patch is not null and patch<>'null'::jsonb then
    if jsonb_typeof(patch)<>'object' or patch-array['day','title','time','address','note']<>'{}'::jsonb
      or jsonb_typeof(patch->'title') is distinct from 'string' or trim(patch->>'title')='' then raise exception 'Invalid edit';end if;
    new_entry:=coalesce(old_entry,jsonb_build_object('id',entry_id))||patch;
    if old_entry is not null and (old_entry->>'day'<>new_entry->>'day' or old_entry->>'time'<>new_entry->>'time') then
      new_entry:=new_entry-'anchorId';
    end if;
    if old_entry is not null and old_entry->>'address'<>new_entry->>'address' then new_entry:=new_entry-'locationPrecision'; end if;
  end if;
  if old_entry is not distinct from new_entry then return jsonb_build_object('accepted',true,'trip',atlas.guest_body(t)); end if;
  select coalesce(jsonb_agg(
    case when x->>'id'=entry_id then new_entry
      when x->>'anchorId'=entry_id and (new_entry is null or new_entry->>'time'='' or new_entry->>'day'<>x->>'day') then x-'anchorId'
      else x end order by i) filter(where x->>'id'<>entry_id or new_entry is not null),'[]'::jsonb)
  into updated from jsonb_array_elements(t->'items') with ordinality a(x,i);
  if old_entry is null and new_entry is not null then updated:=updated||jsonb_build_array(new_entry); end if;
  t:=jsonb_set(t,'{items}',updated);
  if t?'mapPaths' and (new_entry is null or old_entry->>'address' is distinct from new_entry->>'address') then
    t:=jsonb_set(t,'{mapPaths}',coalesce((select jsonb_agg(x) from jsonb_array_elements(t->'mapPaths') x
      where x->>'fromId'<>entry_id and x->>'toId'<>entry_id),'[]'::jsonb));
  end if;
  perform atlas.validate_trip(t);
  if octet_length(t::text)>128000 then raise exception 'Trip too large'; end if;
  select jsonb_agg(case when x->>'id'=target.trip_id then t else x end order by i)
    into updated from jsonb_array_elements(lib.snapshot->'trips') with ordinality a(x,i);
  if octet_length(jsonb_set(lib.snapshot,'{trips}',updated)::text)>512000 then raise exception 'Library too large'; end if;
  update atlas.library set snapshot=jsonb_set(lib.snapshot,'{trips}',updated),revision=revision+1,updated_at=now() where subject=target.owner_id;
  insert into atlas.trip_activity(owner_id,trip_id,actor,display_name,before_entry,after_entry)
    values(target.owner_id,target.trip_id,actor,target.display_name,old_entry,new_entry);
  return jsonb_build_object('accepted',true,'trip',atlas.guest_body(t));
end $$;

revoke all on function atlas.publication_collaborate(text,text,jsonb) from public,anon,authenticated,service_role;
revoke all on function atlas.guest_body(jsonb), atlas.trip_publication_rows(),
  atlas.publication_manage(text,text,jsonb), atlas.publication_read(text,text,jsonb)
  from public,anon,authenticated,service_role;
commit;
