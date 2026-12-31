begin;

-- Reusable traveller identities and thumbnail copies are account-private.
-- Plan membership and invitations remain in atlas.plan / atlas.access.
create table atlas.saved_traveller (
 subject text not null references atlas.library(subject) on delete cascade,
 id text not null check (id ~ '^[A-Za-z0-9_-]{1,120}$' or id ~ '^atlas:user_[a-zA-Z0-9]{1,80}$'),
 name text not null check (length(trim(name)) between 1 and 100 and length(name)<=100),
 atlas_subject text check (atlas_subject is null or atlas_subject ~ '^user_[a-zA-Z0-9]{1,80}$'),
 photo text check (photo is null or octet_length(photo)<=16000),
 photo_set boolean not null default false check (photo_set or photo is null),
 revision bigint not null default 1 check (revision>0),
 primary key(subject,id)
);
alter table atlas.saved_traveller enable row level security;
revoke all on atlas.saved_traveller from public,anon,authenticated,service_role;

-- Retain existing names and photo thumbnails without changing any trip or
-- deleting any previously saved per-trip photo. IDs, not names, identify people.
with prior as (
 select distinct on (l.subject,p.person->>'id')
  l.subject, p.person->>'id' as id, p.person->>'name' as name,
  p.person->>'subject' as atlas_subject, t.trip->>'id' as trip_id
 from atlas.library l
 cross join lateral jsonb_array_elements(l.snapshot->'trips') t(trip)
 cross join lateral jsonb_array_elements(coalesce(t.trip->'travellers','[]'::jsonb)) p(person)
 where p.person->>'id'<>'self' and coalesce(p.person->>'subject','')<>l.subject
 order by l.subject,p.person->>'id',t.trip->>'date' desc,t.trip->>'id'
)
insert into atlas.saved_traveller(subject,id,name,atlas_subject,photo,photo_set)
select p.subject,p.id,p.name,p.atlas_subject,avatar.photo,avatar.person_id is not null
from prior p
left join lateral (
 select a.photo,a.person_id from atlas.traveller_photo a
 where a.subject=p.subject and (a.person_id=p.id or a.person_id='atlas:'||p.atlas_subject)
 order by (a.trip_id=p.trip_id) desc,a.revision desc,a.trip_id,a.person_id
 limit 1
) avatar on true;

-- The organiser has one reusable private avatar too.
insert into atlas.saved_traveller(subject,id,name,atlas_subject,photo,photo_set)
select distinct on (p.subject) p.subject,'self','You',p.subject,p.photo,true
from atlas.traveller_photo p
where p.person_id='self'
order by p.subject,p.revision desc,p.trip_id;

create function atlas.saved_traveller_json(p atlas.saved_traveller) returns jsonb
language sql security invoker set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'photo',p.photo,'photoSet',p.photo_set,'revision',p.revision)
  || case when p.atlas_subject is null then '{}'::jsonb
     else jsonb_build_object('subject',p.atlas_subject) end
$$;
revoke all on function atlas.saved_traveller_json(atlas.saved_traveller) from public,anon,authenticated,service_role;

alter function atlas.sync(text,text,jsonb) rename to sync_before_saved_travellers;
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 profile_id text:=args->>'personId'; label text:=args->>'name';
 linked text:=args->>'subject'; thumbnail text:=args->>'photo';
 picture_set boolean; jpeg_bytes bytea; existing atlas.saved_traveller;
 rev bigint; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if cmd not in ('directory_read','directory_save') then
  return atlas.sync_before_saved_travellers(actor,cmd,args);
 end if;
 if actor is null or not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then
  raise exception 'Not enrolled' using errcode='42501';
 end if;
 perform 1 from atlas.library where subject=actor for update;
 if not found then raise exception 'Not enrolled' using errcode='42501';end if;
 if cmd='directory_read' then
  select jsonb_build_object('rows',coalesce(jsonb_agg(atlas.saved_traveller_json(p) order by p.id),'[]'::jsonb))
   into result from atlas.saved_traveller p where p.subject=actor;
 else
  if profile_id is null or (profile_id !~ '^[A-Za-z0-9_-]{1,120}$' and profile_id !~ '^atlas:user_[a-zA-Z0-9]{1,80}$')
   or jsonb_typeof(args->'name') is distinct from 'string' or length(trim(label)) not between 1 and 100 or length(label)>100
   or (args?'subject' and (jsonb_typeof(args->'subject') is distinct from 'string' or linked !~ '^user_[a-zA-Z0-9]{1,80}$'))
   or (profile_id='self' and linked is not null and linked<>actor)
   or jsonb_typeof(args->'photoSet') is distinct from 'boolean'
   or (jsonb_typeof(args->'photo') is distinct from 'null' and jsonb_typeof(args->'photo') is distinct from 'string') then raise exception 'Invalid saved traveller';end if;
  picture_set:=(args->>'photoSet')::boolean;
  if thumbnail is not null then
   if not picture_set or octet_length(thumbnail)>16000 or thumbnail !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then raise exception 'Invalid photo';end if;
   begin
    jpeg_bytes:=decode(substring(thumbnail from 24),'base64');
    if octet_length(jpeg_bytes)<4 or substring(jpeg_bytes from 1 for 3)<>decode('ffd8ff','hex')
     or substring(jpeg_bytes from octet_length(jpeg_bytes)-1 for 2)<>decode('ffd9','hex') then raise exception 'Invalid JPEG';end if;
   exception when others then raise exception 'Invalid photo';end;
  end if;
  select * into existing from atlas.saved_traveller p where p.subject=actor and p.id=profile_id;
  rev:=coalesce(existing.revision,0);
  if args->>'base' is distinct from rev::text then
   result:=jsonb_build_object('accepted',false,'record',
    case when rev=0 then jsonb_build_object('id',profile_id,'name',label,'photo',null,'photoSet',false,'revision',0)
     else atlas.saved_traveller_json(existing) end);
  else
   if rev=0 and (select count(*) from atlas.saved_traveller p where p.subject=actor)>=500 then raise exception 'Saved traveller limit';end if;
   if rev=0 or (existing.name,existing.atlas_subject,existing.photo,existing.photo_set) is distinct from (label,linked,thumbnail,picture_set) then
    insert into atlas.saved_traveller(subject,id,name,atlas_subject,photo,photo_set,revision)
     values(actor,profile_id,label,linked,thumbnail,picture_set,rev+1)
     on conflict(subject,id) do update set name=excluded.name,atlas_subject=excluded.atlas_subject,
      photo=excluded.photo,photo_set=excluded.photo_set,revision=excluded.revision
     returning * into existing;
   end if;
   result:=jsonb_build_object('accepted',true,'record',atlas.saved_traveller_json(existing));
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
