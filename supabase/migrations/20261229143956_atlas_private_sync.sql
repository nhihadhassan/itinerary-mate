begin;
create schema atlas;
revoke all on schema atlas from public;
create table atlas.pilot(issuer text,subject text,primary key(issuer,subject));
create table atlas.plan(id uuid primary key, owner_id text not null, revision bigint not null, body jsonb not null,updated_at timestamptz default now());
create table atlas.access(plan_id uuid references atlas.plan on delete cascade,subject text,permission text check(permission in ('viewer','editor')),primary key(plan_id,subject));
create table atlas.invite(code uuid primary key default gen_random_uuid(), plan_id uuid references atlas.plan on delete cascade,subject text,permission text check(permission in ('viewer','editor')),expires timestamptz default now()+interval '24 hours');
create table atlas.receipt(actor text,op uuid,plan_id uuid,rev bigint,digest text,primary key(actor,op));
create table atlas.meter(product text primary key, enabled boolean default false,cap bigint check(cap>=0),headroom bigint check(headroom>=0),used bigint default 0,observed timestamptz,ends timestamptz);
create table atlas.hold(product text,op uuid,units bigint,primary key(product,op));
do $$ declare t text;
begin
 foreach t in array array['pilot','plan','access','invite','receipt','meter','hold'] loop
 execute format('alter table atlas.%I enable row level security',t);
 end loop;
end $$;
-- No direct table grants or policies. All access through checked RPC.
create function atlas.reserve(product_name text,op_id uuid,units_needed bigint) returns boolean
language plpgsql set search_path='' as $$
begin
 if units_needed is null or units_needed<=0 then return false;end if;
 insert into atlas.hold values(product_name,op_id,units_needed) on conflict do nothing;
 if not found then return false;end if;
 update atlas.meter set used=used+units_needed, headroom=headroom-units_needed
 where product=product_name and enabled and now()<ends and observed between now()-interval '24 hours' and now()
 and used+units_needed<=cap*0.90 and headroom>=units_needed;
 if found then return true;end if;
 delete from atlas.hold where product=product_name and op=op_id;
 return false;
end $$;
create function atlas.atlas_command(actor_id text,action text,pid uuid default null,base bigint default null,op uuid default null,payload jsonb default '{}') returns jsonb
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
 delete from atlas.invite where code=op and subject=actor_id and expires>now() returning * into inv;
 if not found then raise exception 'Invite unavailable';end if;
 insert into atlas.access values(inv.plan_id,actor_id,inv.permission) on conflict(plan_id,subject) do update set permission=excluded.permission;
 return to_jsonb(inv.plan_id);
 end if;
 if pid is null then raise exception 'Missing ID';end if;
 perform pg_advisory_xact_lock(hashtextextended(pid::text,0));
 select * into p from atlas.plan where id=pid for update;
 if p.id is null and action='write' and base=0 then
 if (select count(*) from atlas.plan where owner_id=actor_id)>=40 then raise exception 'Pilot trip limit';end if;
 perm:='owner';
 elsif actor_id=p.owner_id then perm:='owner';
 else select permission into perm from atlas.access where plan_id=pid and subject=actor_id;end if;
 if perm is null or perm='viewer' then raise exception 'Access denied' using errcode='42501';end if;
 if action in ('invite','revoke') and perm='owner' and target_id<>actor_id then
 delete from atlas.invite where plan_id=pid and subject=target_id;
 if action='revoke' then delete from atlas.access where plan_id=pid and subject=target_id;return 'true';end if;
 if not exists(select 1 from atlas.pilot where subject=target_id and issuer='atlas-clerk') then raise exception 'Unknown recipient';end if;
 if (select count(*) from atlas.invite where expires>now() and plan_id in (select id from atlas.plan where owner_id=actor_id))>=5 then raise exception 'Invite limit';end if;
 insert into atlas.invite(plan_id,subject,permission) values(pid,target_id,coalesce(payload->>'role','viewer')) returning * into inv;
 return to_jsonb(inv.code);
 end if;
 if action is distinct from 'write' or op is null or base is null or payload is null or (payload->>'id') is distinct from pid::text
 or jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_typeof(payload->'stops') is distinct from 'array'
 or octet_length(payload::text)>128000 or payload ?| array['archive','tickets','privateNotes'] then raise exception 'Invalid command';end if;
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
create table atlas.library(
 subject text primary key,
 revision bigint not null default 0,
 snapshot jsonb not null default '{"trips":[],"saved":[]}',
 updated_at timestamptz default now()
);
create table atlas.usage_month(month date primary key,calls int default 0,bytes bigint default 0);
alter table atlas.library enable row level security;
create index invite_by_plan on atlas.invite(plan_id);
alter table atlas.usage_month enable row level security;
insert into atlas.meter(product,cap,headroom) values ('map',0,0),('directions',0,0),('ai',0,0),('r2',0,0);

-- Actor is the subject from the verified Atlas session, never a request field.
create function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare lib atlas.library; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if actor is null or actor !~ '^user_[a-zA-Z0-9]{1,80}$' then raise exception 'Invalid identity' using errcode='42501';end if;
 if cmd='connect' and not exists(select 1 from atlas.library where subject=actor) then
  perform pg_advisory_xact_lock(hashtextextended('atlas.pilot',0));
  if (select count(*) from atlas.library)>=20 then raise exception 'Pilot full' using errcode='42501';end if;
  insert into atlas.library(subject) values(actor) on conflict do nothing;
  insert into atlas.pilot values('atlas-clerk',actor) on conflict do nothing;
 end if;
 if not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then raise exception 'Not enrolled' using errcode='42501';end if;
 select * into strict lib from atlas.library where subject=actor for update;
 if cmd in ('list','invite','accept','revoke','write') then
  result:=atlas.atlas_command(actor,cmd,(args->>'pid')::uuid,(args->>'base')::bigint,(args->>'op')::uuid,args->'payload');
 elsif cmd in ('connect','read','save') then
  if cmd='save' and lib.revision=(args->>'base')::bigint then
   if jsonb_typeof(args->'snapshot'->'trips') is distinct from 'array'
    or jsonb_typeof(args->'snapshot'->'saved') is distinct from 'array'
    or (args->'snapshot')-'trips'-'saved'<>'{}'::jsonb
    or octet_length((args->'snapshot')::text)>512000 then raise exception 'Invalid library';end if;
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
revoke all on schema atlas from public, anon, authenticated, service_role;
revoke all on all tables in schema atlas from public, anon, authenticated, service_role;
revoke all on all functions in schema atlas from public, anon, authenticated, service_role;
commit;
