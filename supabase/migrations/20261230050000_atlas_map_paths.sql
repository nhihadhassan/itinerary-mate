begin;
-- Validate optional map annotations and saved geometry before accepting new writers.
create or replace function atlas.validate_trip(t jsonb) returns void language plpgsql set search_path='' as $$
declare s jsonb; i jsonb; k text; duration integer:=1; stamp text;
begin
 if jsonb_typeof(t) is distinct from 'object' or t-array['id','title','country','style','season','zone','stops','ideas','date','pace','interests','items','photo','source','deleted','sync','dayOrigins','dayStarts','journeyEstimates','mapPaths']<>'{}'::jsonb then raise exception 'Invalid trip'; end if;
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
  if s-array['name','nights','locked','min','want','origin']<>'{}'::jsonb or (s?'locked' and jsonb_typeof(s->'locked')<>'boolean') then raise exception 'Invalid stay';end if;
  if s?'origin' and jsonb_typeof(s->'origin')<>'string' then raise exception 'Invalid origin';end if;
  foreach k in array array['min','want'] loop
   if s?k and (jsonb_typeof(s->k)<>'number' or s->>k !~ '^[0-9]{1,3}$' or (s->>k)::numeric>366) then raise exception 'Invalid stay constraint';end if;
  end loop;
  duration:=duration+(s->>'nights')::integer;
  if duration>366 then raise exception 'Invalid trip duration';end if;
 end loop;
 foreach k in array array['dayOrigins','dayStarts'] loop
  if t?k then
   if jsonb_typeof(t->k)<>'object' then raise exception 'Invalid day settings';end if;
   if exists(select 1 from jsonb_each(t->k) d where d.key !~ '^[0-9]{1,3}$' or case when d.key ~ '^[0-9]{1,3}$' then d.key::integer not between 1 and duration else true end or jsonb_typeof(d.value)<>'string' or (k='dayStarts' and d.value#>>'{}' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') or (k='dayOrigins' and d.value#>>'{}'='')) then raise exception 'Invalid day settings';end if;
  end if;
 end loop;
 if t?'journeyEstimates' then
  if jsonb_typeof(t->'journeyEstimates')<>'array' then raise exception 'Invalid estimates';end if;
  for s in select value from jsonb_array_elements(t->'journeyEstimates') loop
   if jsonb_typeof(s) is distinct from 'object' or s-array['from','to','estimate']<>'{}'::jsonb or jsonb_typeof(s->'from') is distinct from 'string' or jsonb_typeof(s->'to') is distinct from 'string' or s->>'from'='' or s->>'to'='' or jsonb_typeof(s->'estimate') is distinct from 'object' or (s->'estimate')-array['minutes','mode','source','bufferMinutes']<>'{}'::jsonb or jsonb_typeof(s->'estimate'->'minutes') is distinct from 'number' or s->'estimate'->>'minutes' !~ '^[0-9]{1,4}$' or (s->'estimate'->>'minutes')::numeric>1440 or (s->'estimate'?'bufferMinutes' and (jsonb_typeof(s->'estimate'->'bufferMinutes')<>'number' or s->'estimate'->>'bufferMinutes' !~ '^[0-9]{1,4}$' or (s->'estimate'->>'bufferMinutes')::numeric>1440)) or coalesce(s->'estimate'->>'mode','') not in ('walk','drive','boat') or jsonb_typeof(s->'estimate'->'source') is distinct from 'string' or s->'estimate'->>'source'='' then raise exception 'Invalid estimate';end if;
  end loop;
 end if;
 for i in select value from jsonb_array_elements(t->'items') loop
  foreach k in array array['id','title','time','address'] loop
   if jsonb_typeof(i->k) is distinct from 'string' then raise exception 'Invalid stop field';end if;
  end loop;
  if i->>'id' !~ '^[a-zA-Z0-9_-]+$' or jsonb_typeof(i->'day') is distinct from 'number' or i->>'day' !~ '^[0-9]{1,3}$' or (i->>'day')::integer>duration or (i->>'time'<>'' and i->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then raise exception 'Invalid stop';end if;
  if i-array['id','day','title','time','address','done','note','locked','zone','idea','anchorId','durationMinutes','locationPrecision']<>'{}'::jsonb or (i?'done' and jsonb_typeof(i->'done')<>'boolean') or (i?'locked' and jsonb_typeof(i->'locked')<>'boolean') then raise exception 'Invalid stop';end if;
  if i?'locationPrecision' and (jsonb_typeof(i->'locationPrecision')<>'string' or i->>'locationPrecision' not in ('approximate','confirmed')) then raise exception 'Invalid location precision';end if;
  if i?'durationMinutes' and (jsonb_typeof(i->'durationMinutes')<>'number' or i->>'durationMinutes' !~ '^[0-9]{1,4}$' or (i->>'durationMinutes')::integer not between 1 and 1440) then raise exception 'Invalid duration';end if;
  if i?'anchorId' and (jsonb_typeof(i->'anchorId')<>'string' or i->>'time'<>'' or i->>'day'='0' or i->>'locked'='true' or not exists(select 1 from jsonb_array_elements(t->'items') a where a->>'id'=i->>'anchorId' and a->>'day'=i->>'day' and a->>'time'<>'')) then raise exception 'Invalid anchor';end if;
  if i?'note'  and jsonb_typeof(i->'note') not in ('string','null') then raise exception 'Invalid note';end if;
  if i?'idea' then
   if jsonb_typeof(i->'idea') is distinct from 'object' or (i->'idea')-array['guideId','category','priority','source','bookmarked']<>'{}'::jsonb
     or (i->'idea'?'bookmarked' and jsonb_typeof(i->'idea'->'bookmarked')<>'boolean')
     or jsonb_typeof(i->'idea'->'category') is distinct from 'string'
     or jsonb_typeof(i->'idea'->'priority') is distinct from 'string'
     or i->'idea'->>'priority' not in ('Must do','Interested','Maybe')
     or (i->'idea'?'guideId' and (jsonb_typeof(i->'idea'->'guideId')<>'string' or i->'idea'->>'guideId' !~ '^[a-zA-Z0-9_-]+$'))
     or (i->'idea'?'source' and (jsonb_typeof(i->'idea'->'source')<>'string' or i->'idea'->>'source' !~* '^https://[^[:space:]]+$'))
   then raise exception 'Invalid idea details'; end if;
  end if;
  if i?'zone' and (jsonb_typeof(i->'zone')<>'string' or not exists(select 1 from pg_catalog.pg_timezone_names where name=i->>'zone')) then raise exception 'Invalid stop timezone';end if;
 end loop;
 if (select count(*) from jsonb_array_elements(t->'items'))<>(select count(distinct v->>'id') from jsonb_array_elements(t->'items') v) then raise exception 'Duplicate stop IDs';end if;
 if t?'mapPaths' then
  if jsonb_typeof(t->'mapPaths') is distinct from 'array' then raise exception 'Invalid map paths';end if;
  if jsonb_array_length(t->'mapPaths')>100 then raise exception 'Too many map paths';end if;
  for s in select value from jsonb_array_elements(t->'mapPaths') loop
   if jsonb_typeof(s) is distinct from 'object' or s-array['fromId','toId','mode','points','source']<>'{}'::jsonb or
    jsonb_typeof(s->'fromId') is distinct from 'string' or s->>'fromId' !~ '^[a-zA-Z0-9_-]+$' or
    jsonb_typeof(s->'toId') is distinct from 'string' or s->>'toId' !~ '^[a-zA-Z0-9_-]+$' or s->>'fromId'=s->>'toId' or
    coalesce(s->>'mode','') not in ('walk','drive','rail','boat','cable') or
    jsonb_typeof(s->'source') is distinct from 'string' or length(trim(s->>'source'))=0 or length(s->>'source')>500 or
    jsonb_typeof(s->'points') is distinct from 'array' then raise exception 'Invalid saved map path';end if;
   if jsonb_array_length(s->'points') not between 2 and 2000 then raise exception 'Invalid path length';end if;
   for i in select value from jsonb_array_elements(s->'points') loop
    if jsonb_typeof(i) is distinct from 'array' then raise exception 'Invalid path point';end if;
    if jsonb_array_length(i)<>2 or jsonb_typeof(i->0) is distinct from 'number' or jsonb_typeof(i->1) is distinct from 'number' then raise exception 'Invalid path point';end if;
    if abs((i->>0)::numeric)>180 or abs((i->>1)::numeric)>90 then raise exception 'Invalid path point';end if;
   end loop;
   if not exists(select 1 from jsonb_array_elements(s->'points') p where p<>s->'points'->0) then raise exception 'Invalid path point';end if;
  end loop;
  if (select count(*) from jsonb_array_elements(t->'mapPaths'))<>(select count(distinct (p->>'fromId',p->>'toId')) from jsonb_array_elements(t->'mapPaths') p) then raise exception 'Duplicate saved map paths';end if;
 end if;
 if t?'deleted' and (jsonb_typeof(t->'deleted')<>'number' or (t->>'deleted')::numeric<=0) then raise exception 'Invalid deletion';end if;
 if t?'sync' then
  if t->'sync'-array['user','revision']<>'{}'::jsonb or jsonb_typeof(t->'sync'->'user') is distinct from 'string' or jsonb_typeof(t->'sync'->'revision') is distinct from 'number' or t->'sync'->>'revision' !~ '^[1-9][0-9]{0,15}$' then raise exception 'Invalid shared revision';end if;
 end if;
end $$;
create or replace function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare lib atlas.library; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if actor is null or actor !~ '^user_[a-zA-Z0-9]{1,80}$' then raise exception 'Invalid identity' using errcode='42501';end if;
 if not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then raise exception 'Not enrolled' using errcode='42501';end if;
 if cmd in ('write','save') and args->>'planningVersion' is distinct from '3' then raise exception 'Update Atlas before saving this plan';end if;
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

-- Validate the old stored snapshots before allowing the new writers.
do $$ declare row_snapshot jsonb; row_plan jsonb;
begin
 for row_snapshot in select snapshot from atlas.library loop perform atlas.validate_library(row_snapshot);end loop;
 for row_plan in select body from atlas.plan loop perform atlas.validate_trip(row_plan);end loop;
end $$;
commit;
