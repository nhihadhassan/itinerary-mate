begin;
-- A revoked member must not regain access using an invitation they kept.
create function atlas.replace_invitation_on_revoke() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  update atlas.publication set join_code=gen_random_uuid()
  where owner_id=old.owner_id and trip_id=old.trip_id
    and visibility='friends' and join_code is not null;
  return old;
end $$;
create trigger publication_friend_revoked after delete on atlas.publication_friend
for each row execute function atlas.replace_invitation_on_revoke();
revoke all on function atlas.replace_invitation_on_revoke() from public,anon,authenticated,service_role;
commit;
