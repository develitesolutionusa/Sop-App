-- Runtime login role for the Next.js server. It is not the owner, so RLS applies to every
-- query it makes. Its password is set by `npm run db:set-app-password`, never in SQL.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'sop_app') then
    create role sop_app login nobypassrls;
  end if;
end
$$;

-- All app data access switches to app_user (see lib/db/with-user.ts), so the login role
-- only needs membership in it.
grant app_user to sop_app;

do $$
begin
  execute format('grant connect on database %I to sop_app', current_database());
end
$$;

grant usage on schema public to sop_app;

-- Better Auth reads and writes its own tables directly, as the login role.
grant select, insert, update, delete on "user", "session", "account", "verification" to sop_app;
