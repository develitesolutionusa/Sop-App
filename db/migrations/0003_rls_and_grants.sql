-- Row Level Security and column grants.
-- The app role can never write role, status or approval fields directly.
-- Those changes go through security definer functions (0004).

alter table store_settings enable row level security;
alter table profiles enable row level security;
alter table checklists enable row level security;
alter table tasks enable row level security;
alter table task_completions enable row level security;
alter table audit_log enable row level security;
alter table app_private_config enable row level security;

-- app_private_config: RLS on with no policies and no grants.
revoke all on app_private_config from app_user, public;

-- Reads
grant select on store_settings, profiles, checklists, tasks, task_completions, audit_log to app_user;

-- Writes allowed directly, limited by columns and policies
grant update (store_name, timezone, grace_minutes, undo_minutes, updated_at) on store_settings to app_user;
grant update (full_name, phone) on profiles to app_user;
grant insert, update on checklists to app_user;
grant insert, update on tasks to app_user;

-- Completions, undo and audit rows are written only by functions in 0004.

create policy store_settings_read on store_settings for select to app_user
  using (is_active_user());
create policy store_settings_admin_update on store_settings for update to app_user
  using (is_admin()) with check (is_admin());

create policy profiles_read on profiles for select to app_user
  using (id = current_app_user_id() or is_admin());
create policy profiles_update_own on profiles for update to app_user
  using (id = current_app_user_id()) with check (id = current_app_user_id());
create policy profiles_admin_update on profiles for update to app_user
  using (is_admin()) with check (is_admin());

create policy checklists_read on checklists for select to app_user
  using (is_admin() or (is_active_user() and is_active));
create policy checklists_admin_write on checklists for all to app_user
  using (is_admin()) with check (is_admin());

create policy tasks_read on tasks for select to app_user
  using (is_admin() or (is_active_user() and archived_at is null));
create policy tasks_admin_write on tasks for all to app_user
  using (is_admin()) with check (is_admin());

create policy completions_read on task_completions for select to app_user
  using (
    is_admin()
    or (is_active_user() and (completed_by = current_app_user_id() or store_date = store_today()))
  );

create policy audit_read on audit_log for select to app_user
  using (is_admin());
