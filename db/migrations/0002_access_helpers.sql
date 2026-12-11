-- Application role and identity helpers.
--
-- The server sets the signed-in user for each transaction with:
--   select set_config('app.user_id', '<user id>', true);
-- All RLS policies read that value through current_app_user_id().
-- The app connects as a login role that is a member of app_user (see README).

create role app_user nologin;

grant usage on schema public to app_user;

create function current_app_user_id() returns text
language sql stable
set search_path = public, pg_temp
as $$
  select nullif(current_setting('app.user_id', true), '')
$$;

create function is_active_user() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles p
    where p.id = current_app_user_id() and p.status = 'active'
  )
$$;

create function is_admin() returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from profiles p
    where p.id = current_app_user_id() and p.role = 'admin' and p.status = 'active'
  )
$$;

-- Wall-clock time in the store timezone, and the store's date.
create function store_now() returns timestamp
language sql stable security definer
set search_path = public, pg_temp
as $$
  select now() at time zone (select s.timezone from store_settings s where s.id = 1)
$$;

create function store_today() returns date
language sql stable security definer
set search_path = public, pg_temp
as $$
  select store_now()::date
$$;
