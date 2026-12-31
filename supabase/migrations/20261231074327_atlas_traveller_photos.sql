begin;
-- A private thumbnail collection, independent of the trip plan and its shared access.
create table atlas.traveller_photo (
 subject text not null references atlas.library(subject) on delete cascade,
 trip_id text not null check (trip_id ~ '^[A-Za-z0-9_-]{1,120}$'),
 person_id text not null check (person_id ~ '^[A-Za-z0-9_-]{1,120}$' or person_id ~ '^atlas:user_[a-zA-Z0-9]{1,80}$'),
 revision bigint not null check (revision>0),
 photo text check (photo is null or octet_length(photo)<=16000),
 primary key(subject,trip_id,person_id)
);
alter table atlas.traveller_photo enable row level security;
revoke all on atlas.traveller_photo from public,anon,authenticated,service_role;

alter function atlas.sync(text,text,jsonb) rename to sync_before_traveller_photos;
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 id text:=args->>'tripId'; person text:=args->>'personId';
 thumbnail text:=args->>'photo'; jpeg_bytes bytea; existing atlas.traveller_photo;
 rev bigint; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if cmd not in ('photo_read','photo_save') then return atlas.sync_before_traveller_photos(actor,cmd,args);end if;
 if actor is null or not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then
  raise exception 'Not enrolled' using errcode='42501';
 end if;
 -- The verified caller can only access their own private collection.
 perform 1 from atlas.library where subject=actor for update;
 if not found then raise exception 'Not enrolled' using errcode='42501';end if;
 if id is null or id !~ '^[A-Za-z0-9_-]{1,120}$' then raise exception 'Invalid trip id';end if;
 if cmd='photo_read' then
  select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',p.person_id,'photo',p.photo,'revision',p.revision) order by p.person_id),'[]'::jsonb))
   into result from atlas.traveller_photo p where p.subject=actor and p.trip_id=id;
 else
  if person is null or (person !~ '^[A-Za-z0-9_-]{1,120}$' and person !~ '^atlas:user_[a-zA-Z0-9]{1,80}$') then raise exception 'Invalid traveller id';end if;
  if jsonb_typeof(args->'photo') is distinct from 'string' and jsonb_typeof(args->'photo') is distinct from 'null' then
   raise exception 'Invalid photo';
  end if;
  if thumbnail is not null then
   if octet_length(thumbnail)>16000 or thumbnail !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then raise exception 'Invalid photo';end if;
   begin
    jpeg_bytes:=decode(substring(thumbnail from 24),'base64');
    if octet_length(jpeg_bytes)<4 or substring(jpeg_bytes from 1 for 3)<>decode('ffd8ff','hex')
     or substring(jpeg_bytes from octet_length(jpeg_bytes)-1 for 2)<>decode('ffd9','hex') then raise exception 'Invalid JPEG';end if;
   exception when others then raise exception 'Invalid photo';end;
  end if;
  select * into existing from atlas.traveller_photo p where p.subject=actor and p.trip_id=id and p.person_id=person;
  rev:=coalesce(existing.revision,0);
  if args->>'base' is distinct from rev::text then
   result:=jsonb_build_object('accepted',false,'revision',rev,'photo',existing.photo);
  elsif not (thumbnail is distinct from existing.photo) then
   result:=jsonb_build_object('accepted',true,'revision',rev,'photo',thumbnail);
  else
   if rev=0 and ((select count(*) from atlas.traveller_photo p where p.subject=actor and p.trip_id=id)>=128
    or (select count(*) from atlas.traveller_photo p where p.subject=actor)>=2500) then raise exception 'Photo storage limit';end if;
   insert into atlas.traveller_photo(subject,trip_id,person_id,revision,photo)
    values(actor,id,person,rev+1,thumbnail)
    on conflict(subject,trip_id,person_id) do update set revision=excluded.revision,photo=excluded.photo;
   result:=jsonb_build_object('accepted',true,'revision',rev+1,'photo',thumbnail);
  end if;
 end if;
 insert into atlas.usage_month(month) values(period) on conflict do nothing;
 update atlas.usage_month set calls=calls+1,bytes=bytes+octet_length(result::text)+coalesce(octet_length(thumbnail),0)+1024
  where month=period and calls<10000 and bytes+octet_length(result::text)+coalesce(octet_length(thumbnail),0)+1024<=800000000;
 if not found then raise exception 'Quota' using errcode='P0003';end if;
 return result;
end $$;
revoke all on function atlas.sync(text,text,jsonb) from public,anon,authenticated,service_role;
commit;
