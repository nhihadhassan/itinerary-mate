begin;
create table atlas.ai_request (
  op uuid primary key,
  subject text not null,
  requested_at timestamptz not null default now()
);
alter table atlas.ai_request enable row level security;
revoke all on atlas.ai_request from public, anon, authenticated, service_role;

-- The separate, unbilled Google project is the upstream spending stop.
-- Serialize reservations across all users. Failed or timed-out requests count.
create function atlas.reserve_ai(actor text, request_id uuid) returns text
language plpgsql security invoker set search_path='' as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  month_start timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  if not exists (select 1 from atlas.pilot where issuer='atlas-clerk' and subject=actor) then
    return 'forbidden';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('atlas.ai_request', 0));
  if not exists (select 1 from atlas.meter where product='ai' and enabled) then
    return 'disabled';
  end if;
  if request_id is null or exists (select 1 from atlas.ai_request where op=request_id) then
    return 'duplicate';
  end if;
  if (select count(*) from atlas.ai_request where subject=actor and requested_at>=day_start)>=2
     or (select count(*) from atlas.ai_request where requested_at>=month_start)>=30 then
    return 'limited';
  end if;
  insert into atlas.ai_request(op,subject) values(request_id,actor);
  return 'reserved';
end $$;
revoke all on function atlas.reserve_ai(text,uuid) from public, anon, authenticated, service_role;
commit;
