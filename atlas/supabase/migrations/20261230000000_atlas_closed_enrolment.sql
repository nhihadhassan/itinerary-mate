-- Cloud sync is for approved accounts only. Public sign-up no longer takes a
-- seat or spends quota. To approve someone, add their Atlas ID:
--   insert into atlas.pilot values ('atlas-clerk', 'user_...');
begin;
create or replace function atlas.sync(actor text,cmd text,args jsonb) returns jsonb language plpgsql set search_path='' as $$
declare lib atlas.library; result jsonb; period date:=date_trunc('month',now() at time zone 'UTC')::date;
begin
 if actor is null or actor !~ '^user_[a-zA-Z0-9]{1,80}$' then raise exception 'Invalid identity' using errcode='42501';end if;
 if not exists(select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then raise exception 'Not enrolled' using errcode='42501';end if;
 if cmd='connect' then
  insert into atlas.library(subject) values(actor) on conflict do nothing;
 end if;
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
commit;
