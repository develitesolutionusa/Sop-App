-- Link app profiles to Better Auth users. Requires Better Auth's tables to exist
-- first: run `npx auth@latest migrate --yes --config lib/auth.ts` before db:migrate.
alter table profiles
  add constraint profiles_id_user_fkey
  foreign key (id) references "user" (id) on delete cascade;
