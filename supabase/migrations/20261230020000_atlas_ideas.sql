begin;
-- Preserve compatibility with older trips, and validate optional idea metadata.
create or replace function atlas.validate_trip(t jsonb) returns void language plpgsql set search_path='' as $$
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
  if i-array['id','day','title','time','address','done','note','locked','zone','idea']<>'{}'::jsonb or (i?'done' and jsonb_typeof(i->'done')<>'boolean') or (i?'locked' and jsonb_typeof(i->'locked')<>'boolean') then raise exception 'Invalid stop';end if;
  if i?'note' and jsonb_typeof(i->'note') not in ('string','null') then raise exception 'Invalid note';end if;
  if i?'idea' then
   if jsonb_typeof(i->'idea') is distinct from 'object' or (i->'idea')-array['guideId','category','priority','source']<>'{}'::jsonb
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
 if t?'deleted' and (jsonb_typeof(t->'deleted')<>'number' or (t->>'deleted')::numeric<=0) then raise exception 'Invalid deletion';end if;
 if t?'sync' then
  if t->'sync'-array['user','revision']<>'{}'::jsonb or jsonb_typeof(t->'sync'->'user') is distinct from 'string' or jsonb_typeof(t->'sync'->'revision') is distinct from 'number' or t->'sync'->>'revision' !~ '^[1-9][0-9]{0,15}$' then raise exception 'Invalid shared revision';end if;
 end if;
end $$;
commit;
