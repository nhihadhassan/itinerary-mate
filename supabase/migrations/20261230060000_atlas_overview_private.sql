begin;
-- Personal travel details have their own account namespace. Sharing functions
-- never read this table and old clients cannot overwrite its records.
create table atlas.overview_private(
  subject text not null references atlas.library(subject) on delete cascade,
  trip_id text not null check(trip_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  revision bigint not null default 1,
  details jsonb not null,
  primary key(subject,trip_id)
);
alter table atlas.overview_private enable row level security;
revoke all on atlas.overview_private from public, anon, authenticated, service_role;
create function atlas.validate_overview(v jsonb) returns void language plpgsql set search_path='' as $$
declare field text; row jsonb; item jsonb; permitted text[]; text_field text; required_text text[]; date_value text;
begin
 if jsonb_typeof(v) is distinct from 'object' or
    v-array['budget','currency','scope','costs','flights','packing','visas','locale','destination','position','personalLanguage','phrases'] <> '{}'::jsonb
    or octet_length(v::text)>128000
    or jsonb_typeof(v->'currency') is distinct from 'string' or v->>'currency' !~ '^[A-Z]{3}$'
    or jsonb_typeof(v->'scope') is distinct from 'string' then raise exception 'Invalid personal details'; end if;
 foreach field in array array['budget','position'] loop
  if v?field and (jsonb_typeof(v->field) is distinct from 'number' or (v->>field)::numeric<0 or (v->>field)::numeric>1000000000) then raise exception 'Invalid amount';end if;
 end loop;
 if v?'position' and v->>'position' !~ '^(0|[1-9][0-9]{0,1}|[1-4][0-9]{2})$' then raise exception 'Invalid position';end if;
 foreach field in array array['scope','locale','destination','personalLanguage'] loop
  if v?field and (jsonb_typeof(v->field) is distinct from 'string' or length(v->>field)>2000) then raise exception 'Invalid text';end if;
 end loop;
 foreach field in array array['costs','flights','packing','visas','phrases'] loop
  if jsonb_typeof(v->field) is distinct from 'array' or jsonb_array_length(v->field)>500 then raise exception 'Invalid list';end if;
  permitted:=case field
   when 'costs' then array['id','label','category','currency','planned','actual','paid','recordedCad','booking']
   when 'flights' then array['id','carrier','from','to','departure','arrival','departureZone','arrivalZone','booking','leg']
   when 'packing' then array['id','name','packed']
   when 'visas' then array['id','country','passport','source','checked','status','note']
   else array['local','english','group','pronunciation'] end;
  for row in select value from jsonb_array_elements(v->field) loop
   if jsonb_typeof(row) is distinct from 'object' or row-permitted <> '{}'::jsonb then raise exception 'Invalid record';end if;
   if field<>'phrases' and (jsonb_typeof(row->'id') is distinct from 'string' or row->>'id' !~ '^[A-Za-z0-9_-]{1,120}$') then raise exception 'Invalid record id';end if;
   for item in select value from jsonb_each(row) loop
    if jsonb_typeof(item) not in ('string','number','boolean') or (jsonb_typeof(item)='string' and length(item#>>'{}')>2000) then raise exception 'Invalid record value';end if;
   end loop;
   required_text:=case field
    when 'costs' then array['category','label','currency']
    when 'flights' then array['carrier','from','to','departure','arrival','departureZone','arrivalZone','leg']
    when 'packing' then array['name']
    when 'visas' then array['country','passport','source','checked','status','note']
    else array['local','english'] end;
   foreach text_field in array required_text loop
    if jsonb_typeof(row->text_field) is distinct from 'string' then raise exception 'Invalid record field';end if;
   end loop;
   if row?'booking' and (jsonb_typeof(row->'booking') is distinct from 'string' or row->>'booking' !~ '^[A-Za-z0-9_-]{1,120}$') then raise exception 'Invalid booking link';end if;
   if row?'pronunciation' and jsonb_typeof(row->'pronunciation') is distinct from 'string' then raise exception 'Invalid reading aid';end if;
   if field='costs' then
    if row->>'category' not in ('Flights','Accommodation','Transfers & tours','Food & other') or coalesce(row->>'currency','') !~ '^[A-Z]{3}$' or (row?'paid' and jsonb_typeof(row->'paid') is distinct from 'boolean') or jsonb_typeof(row->'label') is distinct from 'string' then raise exception 'Invalid cost';end if;
    if (row?'planned' and (jsonb_typeof(row->'planned') is distinct from 'number' or (row->>'planned')::numeric not between 0 and 1000000000)) or (row?'actual' and (jsonb_typeof(row->'actual') is distinct from 'number' or (row->>'actual')::numeric not between 0 and 1000000000)) then raise exception 'Invalid cost amount';end if;
    if row?'recordedCad' and (not row?'actual' or jsonb_typeof(row->'recordedCad') is distinct from 'number' or (row->>'recordedCad')::numeric not between 0 and 1000000000) then raise exception 'Invalid recorded conversion';end if;
   elsif field='packing' and (jsonb_typeof(row->'packed') is distinct from 'boolean' or jsonb_typeof(row->'name') is distinct from 'string') then raise exception 'Invalid packing item';
   elsif field='phrases' and (jsonb_typeof(row->'local') is distinct from 'string' or jsonb_typeof(row->'english') is distinct from 'string' or jsonb_typeof(row->'group') is distinct from 'number' or coalesce(row->>'group','') !~ '^[0-3]$') then raise exception 'Invalid phrase';
   elsif field='visas' then
    if coalesce(row->>'status','') not in ('Unchecked','Needs review','Reviewed') or coalesce(row->>'source','') !~ '^(https://|$)' or (row->>'status'='Reviewed' and (btrim(row->>'passport')='' or row->>'source'='' or row->>'checked'='')) then raise exception 'Invalid visa check';end if;
    date_value:=row->>'checked';
    if date_value<>'' then
     begin
      if date_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or to_char(date_value::date,'YYYY-MM-DD')<>date_value then raise exception 'Invalid visa date';end if;
     exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid visa date';end;
    end if;
   elsif field='flights' then
    if coalesce(row->>'leg','') not in ('Outbound','Connection','Return') then raise exception 'Invalid flight';end if;
    foreach text_field in array array['departure','arrival'] loop
     if row->>text_field<>'' then
      if row->>text_field !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception 'Invalid flight date';end if;
      date_value:=left(row->>text_field,10);
      begin
       if to_char(date_value::date,'YYYY-MM-DD')<>date_value then raise exception 'Invalid flight date';end if;
      exception when datetime_field_overflow or invalid_datetime_format then raise exception 'Invalid flight date';end;
     end if;
    end loop;
    foreach text_field in array array['departureZone','arrivalZone'] loop
     if row->>text_field<>'' and not exists(select 1 from pg_catalog.pg_timezone_names where name=row->>text_field) then raise exception 'Invalid flight timezone';end if;
    end loop;
   end if;
  end loop;
  if field<>'phrases' and (select count(*) from jsonb_array_elements(v->field))<>(select count(distinct value->>'id') from jsonb_array_elements(v->field)) then raise exception 'Duplicate record';end if;
 end loop;
end $$;
alter function atlas.sync(text,text,jsonb) rename to sync_before_overview;
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare existing atlas.overview_private; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date; id text:=args->>'tripId'; rev bigint;
begin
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
revoke all on function atlas.validate_overview(jsonb),atlas.sync(text,text,jsonb) from public,anon,authenticated,service_role;
commit;
