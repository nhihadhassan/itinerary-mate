begin;
-- Tour maps carry illustrative geometry and separately named destinations. Exact
-- saved paths and itinerary entries retain their existing format.
create function atlas.valid_tour_point(v jsonb, x_limit numeric, y_limit numeric) returns boolean
language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(v) is distinct from 'array' then return false;end if;
 if jsonb_array_length(v)<>2 or jsonb_typeof(v->0) is distinct from 'number' or jsonb_typeof(v->1) is distinct from 'number' then return false;end if;
 return abs((v->>0)::numeric)<=x_limit and abs((v->>1)::numeric)<=y_limit;
end $$;
create function atlas.validate_tour_map(v jsonb) returns void language plpgsql set search_path='' as $$
declare panel jsonb; place jsonb; leg jsonb; pt jsonb; ids text[]; field text;
begin
 if jsonb_typeof(v) is distinct from 'object' or v-array['panels','note']<>'{}'::jsonb or jsonb_typeof(v->'panels') is distinct from 'array' then raise exception 'Invalid tour map';end if;
 if jsonb_array_length(v->'panels') not between 1 and 6 then raise exception 'Invalid tour map panel count';end if;
 if v?'note' and (jsonb_typeof(v->'note') is distinct from 'string' or length(trim(v->>'note'))=0 or length(v->>'note')>500) then raise exception 'Invalid tour map note';end if;
 for panel in select value from jsonb_array_elements(v->'panels') loop
  if jsonb_typeof(panel) is distinct from 'object' or panel-array['title','caption','width','height','bounds','region','places','legs']<>'{}'::jsonb then raise exception 'Invalid tour panel';end if;
  if jsonb_typeof(panel->'title') is distinct from 'string' or length(trim(panel->>'title'))=0 or length(panel->>'title')>180 or
    (panel?'caption' and (jsonb_typeof(panel->'caption') is distinct from 'string' or length(trim(panel->>'caption'))=0 or length(panel->>'caption')>180)) or
    jsonb_typeof(panel->'width') is distinct from 'number' or jsonb_typeof(panel->'height') is distinct from 'number' or
    (panel->>'width')::numeric not between 280 and 1800 or (panel->>'height')::numeric not between 160 and 1000 or
    (panel?'region' and (jsonb_typeof(panel->'region') is distinct from 'string' or panel->>'region' not in ('world','rio'))) then raise exception 'Invalid tour panel fields';end if;
  if panel?'bounds' then
   if jsonb_typeof(panel->'bounds') is distinct from 'array' then raise exception 'Invalid tour bounds';end if;
   if jsonb_array_length(panel->'bounds')<>4 or not atlas.valid_tour_point(jsonb_build_array(panel->'bounds'->0,panel->'bounds'->1),180,85) or not atlas.valid_tour_point(jsonb_build_array(panel->'bounds'->2,panel->'bounds'->3),180,85) then raise exception 'Invalid tour bounds';end if;
   if (panel->'bounds'->>0)::numeric >= (panel->'bounds'->>2)::numeric or (panel->'bounds'->>1)::numeric >= (panel->'bounds'->>3)::numeric then raise exception 'Invalid tour bounds';end if;
  end if;
  if jsonb_typeof(panel->'places') is distinct from 'array' or jsonb_typeof(panel->'legs') is distinct from 'array' then raise exception 'Invalid tour lists';end if;
  if jsonb_array_length(panel->'places') not between 1 and 40 or jsonb_array_length(panel->'legs')>80 then raise exception 'Invalid tour list lengths';end if;
  ids:=array[]::text[];
  for place in select value from jsonb_array_elements(panel->'places') loop
   if jsonb_typeof(place) is distinct from 'object' or place-array['id','name','point','caption','major','approximate','label']<>'{}'::jsonb or
    jsonb_typeof(place->'id') is distinct from 'string' or place->>'id' !~ '^[a-zA-Z0-9_-]{1,120}$' or place->>'id'=any(ids) or
    jsonb_typeof(place->'name') is distinct from 'string' or length(trim(place->>'name'))=0 or length(place->>'name')>180 or
    not atlas.valid_tour_point(place->'point',180,85) or (place?'caption' and (jsonb_typeof(place->'caption') is distinct from 'string' or length(trim(place->>'caption'))=0 or length(place->>'caption')>180)) or
    (place?'major' and jsonb_typeof(place->'major') is distinct from 'boolean') or (place?'approximate' and jsonb_typeof(place->'approximate') is distinct from 'boolean') then raise exception 'Invalid tour place';end if;
   ids:=array_append(ids,place->>'id');
   if place?'label' then
    if jsonb_typeof(place->'label') is distinct from 'array' then raise exception 'Invalid tour label';end if;
    if jsonb_array_length(place->'label')<>3 or not atlas.valid_tour_point(jsonb_build_array(place->'label'->0,place->'label'->1),300,300) or jsonb_typeof(place->'label'->2) is distinct from 'string' or place->'label'->>2 not in ('start','middle','end') then raise exception 'Invalid tour label';end if;
   end if;
  end loop;
  for leg in select value from jsonb_array_elements(panel->'legs') loop
   if jsonb_typeof(leg) is distinct from 'object' or leg-array['from','to','mode','via','bow','returnTrip','badge']<>'{}'::jsonb or
    jsonb_typeof(leg->'from') is distinct from 'string' or jsonb_typeof(leg->'to') is distinct from 'string' or not (leg->>'from'=any(ids)) or not (leg->>'to'=any(ids)) or leg->>'from'=leg->>'to' or
    jsonb_typeof(leg->'mode') is distinct from 'string' or leg->>'mode' not in ('drive','bus','flight','rail','boat','walk','cable') or
    (leg?'bow' and (jsonb_typeof(leg->'bow') is distinct from 'number' or (leg->>'bow')::numeric not between -1.5 and 1.5)) or
    (leg?'returnTrip' and jsonb_typeof(leg->'returnTrip') is distinct from 'boolean') or
    (leg?'badge' and leg->'badge'<>'false'::jsonb and not atlas.valid_tour_point(leg->'badge',300,300)) then raise exception 'Invalid tour leg';end if;
   if leg?'via' then
    if jsonb_typeof(leg->'via') is distinct from 'array' then raise exception 'Invalid tour waypoints';end if;
    if jsonb_array_length(leg->'via')>100 then raise exception 'Too many tour waypoints';end if;
    for pt in select value from jsonb_array_elements(leg->'via') loop
     if not atlas.valid_tour_point(pt,180,85) then raise exception 'Invalid tour waypoint';end if;
    end loop;
   end if;
  end loop;
 end loop;
end $$;
revoke all on function atlas.valid_tour_point(jsonb,numeric,numeric),atlas.validate_tour_map(jsonb) from public,anon,authenticated,service_role;
create or replace function atlas.validate_trip(t jsonb) returns void language plpgsql set search_path='' as $$
declare s jsonb; i jsonb; k text; duration integer:=1; stamp text;
begin
 if jsonb_typeof(t) is distinct from 'object' or t-array['id','title','country','style','season','zone','stops','ideas','date','pace','interests','items','photo','source','deleted','sync','dayOrigins','dayStarts','journeyEstimates','mapPaths','tourMap']<>'{}'::jsonb then raise exception 'Invalid trip'; end if;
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
 if t?'tourMap' then perform atlas.validate_tour_map(t->'tourMap');end if;
 if t?'deleted' and (jsonb_typeof(t->'deleted')<>'number' or (t->>'deleted')::numeric<=0) then raise exception 'Invalid deletion';end if;
 if t?'sync' then
  if t->'sync'-array['user','revision']<>'{}'::jsonb or jsonb_typeof(t->'sync'->'user') is distinct from 'string' or jsonb_typeof(t->'sync'->'revision') is distinct from 'number' or t->'sync'->>'revision' !~ '^[1-9][0-9]{0,15}$' then raise exception 'Invalid shared revision';end if;
 end if;
end $$;
create or replace function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare existing atlas.overview_private; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date; id text:=args->>'tripId'; rev bigint;
begin
 if cmd in ('save','write') then
  if args->>'planningVersion' is distinct from '4' then raise exception 'Update Atlas before saving this plan';end if;
  -- The pre-overview procedure still validates its version-3 wire envelope.
  args:=jsonb_set(args,'{planningVersion}','3'::jsonb);
 end if;
 if cmd not in ('overview_read','overview_save') then return atlas.sync_before_overview(actor,cmd,args);end if;
 if actor is null or not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then raise exception 'Not enrolled' using errcode='42501';end if;
 if id is null or id !~ '^[A-Za-z0-9_-]{1,120}$' then raise exception 'Invalid trip id';end if;
 -- Serialize on the account library even when no personal row exists yet.
 perform 1 from atlas.library where subject=actor for update;
 if not found then raise exception 'Not enrolled' using errcode='42501';end if;
 select * into existing from atlas.overview_private where subject=actor and trip_id=id;
 rev:=coalesce(existing.revision,0);
 if cmd='overview_save' and args->>'base'=rev::text then
  perform atlas.validate_overview(args->'details');
  insert into atlas.overview_private(subject,trip_id,revision,details) values(actor,id,rev+1,args->'details')
   on conflict(subject,trip_id) do update set revision=excluded.revision,details=excluded.details;
  result:=jsonb_build_object('accepted',true,'revision',rev+1);
 elsif cmd='overview_save' then result:=jsonb_build_object('accepted',false,'revision',rev);
 else result:=jsonb_build_object('revision',rev,'details',existing.details);
 end if;
 insert into atlas.usage_month(month) values(period) on conflict do nothing;
 update atlas.usage_month set calls=calls+1,bytes=bytes+octet_length(result::text)+1024
  where month=period and calls<10000 and bytes+octet_length(result::text)+1024<=800000000;
 if not found then raise exception 'Quota' using errcode='P0003';end if;
 return result;
end $$;

-- Check current stored records before opening the new writer.
do $$ declare row_snapshot jsonb; row_plan jsonb;
begin
 for row_snapshot in select snapshot from atlas.library loop perform atlas.validate_library(row_snapshot);end loop;
 for row_plan in select body from atlas.plan loop perform atlas.validate_trip(row_plan);end loop;
end $$;
commit;
