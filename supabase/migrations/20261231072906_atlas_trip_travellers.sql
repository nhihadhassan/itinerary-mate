begin;

create function atlas.validate_travellers(v jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare person jsonb;
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>50 then
  raise exception 'Invalid travellers';
 end if;
 for person in select value from jsonb_array_elements(v) loop
  if jsonb_typeof(person) is distinct from 'object'
   or person-array['id','name','subject']<>'{}'::jsonb
   or jsonb_typeof(person->'id') is distinct from 'string'
   or person->>'id' !~ '^[A-Za-z0-9_-]{1,120}$'
   or jsonb_typeof(person->'name') is distinct from 'string'
   or length(trim(person->>'name')) not between 1 and 100
   or length(person->>'name')>100
   or (person?'subject' and (jsonb_typeof(person->'subject') is distinct from 'string' or person->>'subject' !~ '^user_[a-zA-Z0-9]{1,80}$')) then
   raise exception 'Invalid traveller';
  end if;
 end loop;
 if (select count(*) from jsonb_array_elements(v)) <>
    (select count(distinct p->>'id') from jsonb_array_elements(v) p)
  or (select count(*) from jsonb_array_elements(v) p where p?'subject') <>
    (select count(distinct p->>'subject') from jsonb_array_elements(v) p where p?'subject') then
  raise exception 'Duplicate traveller';
 end if;
end $$;

alter function atlas.validate_trip(jsonb) rename to validate_trip_before_travellers;
create function atlas.validate_trip(t jsonb) returns void
language plpgsql security invoker set search_path='' as $$
begin
 perform atlas.validate_trip_before_travellers(t-'travellers');
 if t?'travellers' then perform atlas.validate_travellers(t->'travellers');end if;
end $$;

alter function atlas.sync(text,text,jsonb) rename to sync_before_travellers;
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 p atlas.plan; permission text; result jsonb;
 period date:=date_trunc('month',now() at time zone 'UTC')::date;
 trip_key uuid; target text:=args->>'subject'; requested text:=args->>'role';
 roster jsonb; members jsonb; pending jsonb; previous_revision bigint;
begin
 if cmd in ('save','write') then
  if args->>'planningVersion' is distinct from '5' then raise exception 'Update Atlas before saving this plan';end if;
  args:=jsonb_set(args,'{planningVersion}','4'::jsonb);
 end if;
 if cmd not in ('group_read','group_role','group_roster') then
  return atlas.sync_before_travellers(actor,cmd,args);
 end if;
 if actor is null or not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then
  raise exception 'Not enrolled' using errcode='42501';
 end if;
 perform 1 from atlas.library where subject=actor for update;
 if not found then raise exception 'Not enrolled' using errcode='42501';end if;
 if coalesce(args->>'pid','') !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid trip ID';end if;
 trip_key:=(args->>'pid')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(trip_key::text,0));
 select * into p from atlas.plan where plan.id=trip_key for update;
 if not found then
  if cmd<>'group_read' then raise exception 'Access denied' using errcode='42501';end if;
  result:='{"shared":false}'::jsonb;
 else
  if p.owner_id=actor then permission:='owner';
  else select a.permission into permission from atlas.access a where a.plan_id=trip_key and a.subject=actor;end if;
  if permission is null or p.body?'deleted' then raise exception 'Access denied' using errcode='42501';end if;
  previous_revision:=p.revision;
  roster:=coalesce(p.body->'travellers','[]'::jsonb);
  if cmd='group_role' then
   if permission<>'owner' or target is null or target=p.owner_id or coalesce(requested,'') not in ('viewer','editor') then
    raise exception 'Access denied' using errcode='42501';
   end if;
   update atlas.access set permission=requested where plan_id=trip_key and subject=target;
   if not found then raise exception 'Member unavailable';end if;
   delete from atlas.invite where plan_id=trip_key and subject=target;
  elsif cmd='group_roster' then
   if permission not in ('owner','editor') then raise exception 'Access denied' using errcode='42501';end if;
   perform atlas.validate_travellers(args->'travellers');
   -- Compare the roster itself, so concurrent itinerary edits are preserved.
   if args->'base' is distinct from roster then
    raise exception 'Group changed; refresh before updating';
   end if;
   if roster is distinct from args->'travellers' then
    update atlas.plan set body=jsonb_set(body,'{travellers}',args->'travellers'),revision=revision+1,updated_at=now()
     where plan.id=trip_key returning * into p;
    if octet_length(p.body::text)>128000 then raise exception 'Plan limit';end if;
   end if;
   roster:=coalesce(p.body->'travellers','[]'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('subject',a.subject,'role',a.permission) order by a.subject),'[]'::jsonb)
   into members from atlas.access a where a.plan_id=trip_key;
  pending:='[]'::jsonb;
  if permission='owner' then
   select coalesce(jsonb_agg(jsonb_build_object('subject',i.subject,'role',i.permission) order by i.subject),'[]'::jsonb)
    into pending from atlas.invite i where i.plan_id=trip_key and i.expires>now()
    and not exists(select 1 from atlas.access a where a.plan_id=trip_key and a.subject=i.subject);
  end if;
  result:=jsonb_build_object('shared',true,'role',permission,'owner',p.owner_id,'members',members,
   'pending',pending,'travellers',roster,'revision',p.revision,'previousRevision',previous_revision);
 end if;
 insert into atlas.usage_month(month) values(period) on conflict do nothing;
 update atlas.usage_month set calls=calls+1,bytes=bytes+octet_length(result::text)+1024
  where month=period and calls<10000 and bytes+octet_length(result::text)+1024<=800000000;
 if not found then raise exception 'Quota' using errcode='P0003';end if;
 return result;
end $$;

revoke all on function atlas.validate_travellers(jsonb),atlas.validate_trip(jsonb),atlas.sync(text,text,jsonb)
 from public,anon,authenticated,service_role;

do $$ declare row_snapshot jsonb; row_plan jsonb;
begin
 for row_snapshot in select snapshot from atlas.library loop perform atlas.validate_library(row_snapshot);end loop;
 for row_plan in select body from atlas.plan loop perform atlas.validate_trip(row_plan);end loop;
end $$;
commit;
