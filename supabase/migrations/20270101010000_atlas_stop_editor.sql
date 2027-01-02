begin;
-- Optional shared itinerary pricing, mode and selected coordinates.
create function atlas.validate_stop_price(p jsonb) returns void language plpgsql set search_path='' as $$
declare k text; c jsonb;
begin
 if jsonb_typeof(p) is distinct from 'object' or p-array['kind','currency','basis','people','min','max','amount','conversion']<>'{}'::jsonb
  or coalesce(p->>'kind','') not in ('estimate','confirmed','free')
  or coalesce(p->>'basis','') not in ('person','group')
  or jsonb_typeof(p->'currency') is distinct from 'string' or p->>'currency' !~ '^[A-Z]{3}$'
  or jsonb_typeof(p->'people') is distinct from 'number' or p->>'people' !~ '^[0-9]{1,4}$'
  or (p->>'people')::numeric not between 1 and 1000 then raise exception 'Invalid stop price';end if;
 foreach k in array array['min','max','amount'] loop
  if p?k then
   if jsonb_typeof(p->k)<>'number' or (p->>k)::numeric not between 0 and 100000000 then raise exception 'Invalid stop price amount';end if;
  end if;
 end loop;
 if p->>'kind'='estimate' and (not (p?'min' and p?'max') or p?'amount' or (p->>'min')::numeric>(p->>'max')::numeric) then raise exception 'Invalid price range';end if;
 if p->>'kind'='confirmed' and (not (p?'amount') or p?'min' or p?'max') then raise exception 'Invalid confirmed price';end if;
 if p->>'kind'='free' and (p?'amount' or p?'min' or p?'max') then raise exception 'Invalid free price';end if;
 if p?'conversion' then
  c:=p->'conversion';
  if jsonb_typeof(c) is distinct from 'object' or c-array['currency','rate','observed']<>'{}'::jsonb or jsonb_typeof(c->'currency') is distinct from 'string' or c->>'currency' !~ '^[A-Z]{3}$' or jsonb_typeof(c->'rate') is distinct from 'number' or (c->>'rate')::numeric<=0 or (c->>'rate')::numeric>100000000 or (c?'observed' and (jsonb_typeof(c->'observed')<>'string' or c->>'observed' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')) then raise exception 'Invalid price conversion';end if;
 end if;
end $$;
revoke all on function atlas.validate_stop_price(jsonb) from public,anon,authenticated,service_role;
create function atlas.validate_place_photo(p jsonb) returns void language plpgsql set search_path='' as $$
declare k text;
begin
 if jsonb_typeof(p) is distinct from 'object' or p-array['path','source','title','author','license','licenseUrl','caption','context']<>'{}'::jsonb or p->'context' is distinct from 'false'::jsonb then raise exception 'Invalid place photo';end if;
 foreach k in array array['path','source','title','author','license','licenseUrl','caption'] loop
  if jsonb_typeof(p->k) is distinct from 'string' or length(p->>k)>2000 then raise exception 'Invalid place photo';end if;
 end loop;
 if p->>'path' !~ '^https://upload[.]wikimedia[.]org/wikipedia/commons/' or p->>'source' !~ '^https://commons[.]wikimedia[.]org/wiki/File:' or p->>'licenseUrl' !~ '^https://creativecommons[.]org/(licenses|publicdomain)/' or p->>'license' !~* '^(CC BY|CC BY-SA|CC0|Public domain)' or trim(p->>'author')='' then raise exception 'Invalid place photo source';end if;
end $$;
revoke all on function atlas.validate_place_photo(jsonb) from public,anon,authenticated,service_role;
create or replace function atlas.validate_trip_before_travellers(t jsonb) returns void language plpgsql set search_path='' as $$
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
  if i-array['id','day','title','time','address','done','note','locked','zone','idea','anchorId','durationMinutes','locationPrecision','coordinates','price','incomingMode','photoRef']<>'{}'::jsonb or (i?'done' and jsonb_typeof(i->'done')<>'boolean') or (i?'locked' and jsonb_typeof(i->'locked')<>'boolean') then raise exception 'Invalid stop';end if;
  if i?'incomingMode' and (jsonb_typeof(i->'incomingMode')<>'string' or i->>'incomingMode' not in ('walk','drive')) then raise exception 'Invalid travel mode';end if;
  if i?'coordinates' then
   if jsonb_typeof(i->'coordinates')<>'array' then raise exception 'Invalid coordinates';end if;
   if jsonb_array_length(i->'coordinates')<>2 or jsonb_typeof(i->'coordinates'->0)<>'number' or jsonb_typeof(i->'coordinates'->1)<>'number' then raise exception 'Invalid coordinates';end if;
   if abs((i->'coordinates'->>0)::numeric)>180 or abs((i->'coordinates'->>1)::numeric)>90 then raise exception 'Invalid coordinates';end if;
  end if;
  if i?'photoRef' then perform atlas.validate_place_photo(i->'photoRef');end if;
  if i?'price' then perform atlas.validate_stop_price(i->'price');end if;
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


-- Keep traveller and reusable directory wrappers in the call chain.
alter function atlas.sync(text,text,jsonb) rename to sync_before_stop_editor;
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if cmd in ('save','write') then
  if args->>'planningVersion' is distinct from '6' then raise exception 'Update Atlas before saving this plan';end if;
  args:=jsonb_set(args,'{planningVersion}','5'::jsonb);
 end if;
 return atlas.sync_before_stop_editor(actor,cmd,args);
end $$;
revoke all on function atlas.sync(text,text,jsonb) from public,anon,authenticated,service_role;
create or replace function atlas.publication_collaborate(actor text, cmd text, args jsonb) returns jsonb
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
    if jsonb_typeof(patch)<>'object' or jsonb_typeof(patch->'title') is distinct from 'string' or trim(patch->>'title')='' then raise exception 'Invalid edit';end if;
    if args->>'editorVersion'='2' then
      if patch-array['day','title','time','address','note','durationMinutes','anchorId','locationPrecision','done','locked','zone','idea','coordinates','price','photoRef','incomingMode']<>'{}'::jsonb then raise exception 'Invalid edit';end if;
      new_entry:=jsonb_build_object('id',entry_id)||patch;
    else
      if patch-array['day','title','time','address','note']<>'{}'::jsonb then raise exception 'Invalid edit';end if;
      new_entry:=coalesce(old_entry,jsonb_build_object('id',entry_id))||patch;
      if old_entry is not null and (old_entry->>'day'<>new_entry->>'day' or old_entry->>'time'<>new_entry->>'time') then new_entry:=new_entry-'anchorId'; end if;
      if old_entry is not null and old_entry->>'address'<>new_entry->>'address' then new_entry:=new_entry-'locationPrecision'-'coordinates'-'photoRef'; end if;
    end if;
  end if;
  if old_entry is not distinct from new_entry then return jsonb_build_object('accepted',true,'trip',atlas.guest_body(t)); end if;
  select coalesce(jsonb_agg(
    case when x->>'id'=entry_id then new_entry
      when x->>'anchorId'=entry_id and (new_entry is null or new_entry->>'time'='' or new_entry->>'day'<>x->>'day') then x-'anchorId'
      else x end order by i) filter(where x->>'id'<>entry_id or new_entry is not null),'[]'::jsonb)
  into updated from jsonb_array_elements(t->'items') with ordinality a(x,i);
  if old_entry is null and new_entry is not null then updated:=updated||jsonb_build_array(new_entry); end if;
  t:=jsonb_set(t,'{items}',updated);
  if t?'mapPaths' and (new_entry is null or old_entry->>'address' is distinct from new_entry->>'address' or old_entry->'coordinates' is distinct from new_entry->'coordinates') then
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
do $$ declare row_snapshot jsonb; row_plan jsonb;
begin
 for row_snapshot in select snapshot from atlas.library loop perform atlas.validate_library(row_snapshot);end loop;
 for row_plan in select body from atlas.plan loop perform atlas.validate_trip(row_plan);end loop;
end $$;
commit;
