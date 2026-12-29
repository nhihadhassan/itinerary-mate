begin;
-- Validate the complete incoming trip at the database boundary, independently of the browser.
create function atlas.validate_trip(t jsonb) returns void language plpgsql set search_path='' as $$
declare s jsonb; i jsonb; k text; duration integer:=1; stamp text;
begin
 if jsonb_typeof(t) is distinct from 'object' or t-array['id','title','country','style','season','zone','stops','ideas','date','pace','interests','items','photo','source','deleted','sync']<>'{}'::jsonb then raise exception 'Invalid trip'; end if;
 if t?'source' and jsonb_typeof(t->'source')<>'string' then raise exception 'Invalid source';end if;
 if t?'photo' and (jsonb_typeof(t->'photo')<>'number' or t->>'photo' !~ '^[0-9]{1,3}$' or (t->>'photo')::numeric>366) then raise exception 'Invalid photo';end if;
 foreach k in array array['id','title','country','style','season','zone','date','pace'] loop
  if jsonb_typeof(t->k) is distinct from 'string' then raise exception 'Invalid trip field'; end if;
 end loop;
 if t->>'id' !~ '^[a-zA-Z0-9_-]+$' or t->>'id' in ('sample','new') then raise exception 'Invalid trip ID';end if;
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=t->>'zone') then raise exception 'Invalid timezone';end if;
 stamp:=t->>'date';
 if stamp<>'' then
  if stamp !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid date';end if;
  begin
   if to_char(stamp::date,'YYYY-MM-DD')<>stamp then raise exception 'Invalid date';end if;
  exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid date';end;
 end if;
 foreach k in array array['ideas','interests','items','stops'] loop
  if jsonb_typeof(t->k) is distinct from 'array' then raise exception 'Invalid trip array';end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(t->'ideas') v where jsonb_typeof(v)<>'string') or exists(select 1 from jsonb_array_elements(t->'interests') v where jsonb_typeof(v)<>'string') then raise exception 'Invalid trip preferences';end if;
 if jsonb_array_length(t->'stops')=0 then raise exception 'Invalid stops';end if;
 for s in select value from jsonb_array_elements(t->'stops') loop
  if jsonb_typeof(s->'name') is distinct from 'string' or jsonb_typeof(s->'nights') is distinct from 'number' or s->>'nights' !~ '^[0-9]{1,3}$' then raise exception 'Invalid stay';end if;
  if s-array['name','nights','locked','min','want']<>'{}'::jsonb or (s?'locked' and jsonb_typeof(s->'locked')<>'boolean') then raise exception 'Invalid stay';end if;
  foreach k in array array['min','want'] loop
   if s?k and (jsonb_typeof(s->k)<>'number' or s->>k !~ '^[0-9]{1,3}$' or (s->>k)::numeric>366) then raise exception 'Invalid stay constraint';end if;
  end loop;
  duration:=duration+(s->>'nights')::integer;
  if duration>366 then raise exception 'Invalid trip duration';end if;
 end loop;
 for i in select value from jsonb_array_elements(t->'items') loop
  foreach k in array array['id','title','time','address'] loop
   if jsonb_typeof(i->k) is distinct from 'string' then raise exception 'Invalid stop field';end if;
  end loop;
  if i->>'id' !~ '^[a-zA-Z0-9_-]+$' or jsonb_typeof(i->'day') is distinct from 'number' or i->>'day' !~ '^[0-9]{1,3}$' or (i->>'day')::integer>duration or (i->>'time'<>'' and i->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then raise exception 'Invalid stop';end if;
  if i-array['id','day','title','time','address','done','note','locked','zone']<>'{}'::jsonb or (i?'done' and jsonb_typeof(i->'done')<>'boolean') or (i?'locked' and jsonb_typeof(i->'locked')<>'boolean') then raise exception 'Invalid stop';end if;
  if i?'note' and jsonb_typeof(i->'note') not in ('string','null') then raise exception 'Invalid note';end if;
  if i?'zone' and (jsonb_typeof(i->'zone')<>'string' or not exists(select 1 from pg_catalog.pg_timezone_names where name=i->>'zone')) then raise exception 'Invalid stop timezone';end if;
 end loop;
 if (select count(*) from jsonb_array_elements(t->'items'))<>(select count(distinct v->>'id') from jsonb_array_elements(t->'items') v) then raise exception 'Duplicate stop IDs';end if;
 if t?'deleted' and (jsonb_typeof(t->'deleted')<>'number' or (t->>'deleted')::numeric<=0) then raise exception 'Invalid deletion';end if;
 if t?'sync' then
  if t->'sync'-array['user','revision']<>'{}'::jsonb or jsonb_typeof(t->'sync'->'user') is distinct from 'string' or jsonb_typeof(t->'sync'->'revision') is distinct from 'number' or t->'sync'->>'revision' !~ '^[1-9][0-9]{0,15}$' then raise exception 'Invalid shared revision';end if;
 end if;
end $$;
create function atlas.validate_library(s jsonb) returns void language plpgsql set search_path='' as $$
declare t jsonb;
begin
 if jsonb_typeof(s->'trips') is distinct from 'array' or jsonb_typeof(s->'saved') is distinct from 'array' then raise exception 'Invalid library';end if;
 if exists(select 1 from jsonb_array_elements(s->'saved') v where jsonb_typeof(v)<>'string') then raise exception 'Invalid bookmarks';end if;
 for t in select value from jsonb_array_elements(s->'trips') loop perform atlas.validate_trip(t);end loop;
 if (select count(*) from jsonb_array_elements(s->'trips'))<>(select count(distinct v->>'id') from jsonb_array_elements(s->'trips') v) then raise exception 'Duplicate trip IDs';end if;
end $$;
revoke all on function atlas.validate_trip(jsonb), atlas.validate_library(jsonb) from public, anon, authenticated, service_role;

create or replace function atlas.atlas_command(actor_id text,action text,pid uuid default null,base bigint default null,op uuid default null,payload jsonb default '{}') returns jsonb
language plpgsql security invoker set search_path='' as $$
declare

 p atlas.plan; perm text; inv atlas.invite; prev atlas.receipt;
 target_id text:=payload->>'subject'; newrev bigint;
begin
 if not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor_id) then raise exception 'Not enrolled' using errcode='42501';end if;
 if action='list' then
 return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'revision',v.revision,'body',v.body,'permission',case when v.owner_id=actor_id then 'owner' else a.permission end)) from atlas.plan v left join atlas.access a on a.plan_id=v.id and a.subject=actor_id where v.owner_id=actor_id or a.permission is not null),'[]'::jsonb);
 end if;
 if action='accept' then
 select plan_id into pid from atlas.invite where code=op and subject=actor_id and expires>now();
 if pid is null then raise exception 'Invite unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
 delete from atlas.invite where code=op and subject=actor_id and expires>now() returning * into inv;
 if not found then raise exception 'Invite unavailable';end if;
 insert into atlas.access values(inv.plan_id,actor_id,inv.permission) on conflict(plan_id,subject) do update set permission=excluded.permission;
 return to_jsonb(inv.plan_id);
 end if;
 if pid is null then raise exception 'Missing ID';end if;
 perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
 select * into p from atlas.plan where id=pid for update;
 if p.id is null and action='write' and base=0 then
 perform pg_advisory_xact_lock(hashtextextended('atlas.owner:'||actor_id,0));
 if (select count(*) from atlas.plan where owner_id=actor_id)>=40 then raise exception 'Pilot trip limit';end if;
 perm:='owner';
 elsif actor_id=p.owner_id then perm:='owner';
 else select permission into perm from atlas.access where plan_id=pid and subject=actor_id;end if;
 if perm is null or perm='viewer' then raise exception 'Access denied' using errcode='42501';end if;
 if action='delete_shared' and perm='owner' then
 delete from atlas.receipt where plan_id=pid;
 delete from atlas.plan where id=pid;
 return 'true';
 end if;
 if action in ('invite','revoke') and perm='owner' and target_id<>actor_id then
 delete from atlas.invite where plan_id=pid and subject=target_id;
 if action='revoke' then delete from atlas.access where plan_id=pid and subject=target_id;return 'true';end if;
 if not exists(select 1 from atlas.pilot where subject=target_id and issuer='atlas-clerk') then raise exception 'Unknown recipient';end if;
 perform pg_advisory_xact_lock(hashtextextended('atlas.owner:'||actor_id,0));
 if (select count(*) from atlas.invite where expires>now() and plan_id in (select id from atlas.plan where owner_id=actor_id))>=5 then raise exception 'Invite limit';end if;
 insert into atlas.invite(plan_id,subject,permission) values(pid,target_id,coalesce(payload->>'role','viewer')) returning * into inv;
 return to_jsonb(inv.code);
 end if;
 if action is distinct from 'write' or op is null or base is null or payload is null or (payload->>'id') is distinct from pid::text
 or jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_typeof(payload->'stops') is distinct from 'array'
 or octet_length(payload::text)>128000 or payload ?| array['archive','tickets','privateNotes'] then raise exception 'Invalid command';end if;
 if payload?'sync' then raise exception 'Shared metadata is private';end if;
 perform atlas.validate_trip(payload);
 if perm<>'owner' and (payload->'deleted' is distinct from p.body->'deleted' or p.body?'deleted') then raise exception 'Owner required';end if;
 select * into prev from atlas.receipt where actor=actor_id and receipt.op=atlas_command.op;
 if found then
 if prev.plan_id<>pid or prev.digest<>encode(sha256(convert_to(payload::text,'UTF8')),'hex') then raise exception 'Operation mismatch';end if;
 return jsonb_build_object('revision',prev.rev);
 end if;
 if coalesce(p.revision,0)<>base then return jsonb_build_object('conflict',true,'revision',p.revision);end if;
 newrev:=base+1;
 insert into atlas.plan(id,owner_id,revision,body) values(pid,actor_id,newrev,payload)
 on conflict(id) do update set revision=excluded.revision,body=excluded.body,updated_at=now();
 insert into atlas.receipt values(actor_id,op,pid,newrev,encode(sha256(convert_to(payload::text,'UTF8')),'hex'));
 return jsonb_build_object('revision',newrev);
end $$;

create or replace function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare lib atlas.library; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if actor is null or actor !~ '^user_[a-zA-Z0-9]{1,80}$' then raise exception 'Invalid identity' using errcode='42501';end if;
 if not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then raise exception 'Not enrolled' using errcode='42501';end if;
 if cmd='connect' then
  insert into atlas.library(subject) values(actor) on conflict do nothing;
 end if;
 select * into strict lib from atlas.library where subject=actor for update;
 if cmd in ('list','invite','accept','revoke','write','delete_shared') then
  result:=atlas.atlas_command(actor,cmd,(args->>'pid')::uuid,(args->>'base')::bigint,(args->>'op')::uuid,args->'payload');
 elsif cmd in ('connect','read','save') then
  if cmd='save' and lib.revision=(args->>'base')::bigint then
   if jsonb_typeof(args->'snapshot'->'trips') is distinct from 'array'
    or jsonb_typeof(args->'snapshot'->'saved') is distinct from 'array'
    or (args->'snapshot')-'trips'-'saved'<>'{}'::jsonb
    or octet_length((args->'snapshot')::text)>512000 then raise exception 'Invalid library';end if;
   perform atlas.validate_library(args->'snapshot');
   update atlas.library set snapshot=args->'snapshot',revision=revision+1,updated_at=now() where subject=actor returning * into lib;
   result:=jsonb_build_object('revision',lib.revision,'accepted',true);
  else
   result:=jsonb_build_object('subject',actor,'revision',lib.revision,'snapshot',
    case when cmd='read' and lib.revision=(args->>'base')::bigint then null else lib.snapshot end);
  end if;
 else raise exception 'Invalid command'; end if;
 insert into atlas.usage_month(month) values(period) on conflict do nothing;
 update atlas.usage_month set calls=calls+1,bytes=bytes+octet_length(result::text)+1024
 where month=period and calls<10000 and bytes+octet_length(result::text)+1024<=800000000;
 if not found then raise exception 'Quota' using errcode='P0003';end if;
 return result;
end $$;

-- Abort the migration if any existing library would be rejected by the new contract.
do $$ declare row_snapshot jsonb; row_plan jsonb;
begin
 for row_snapshot in select snapshot from atlas.library loop perform atlas.validate_library(row_snapshot);end loop;
 for row_plan in select body from atlas.plan loop perform atlas.validate_trip(row_plan);end loop;
end $$;
commit;
