-- Write paths. Each function checks the signed-in user itself and runs as the
-- owner, so the app role never needs direct insert or update on these tables.

create function record_completion(
  p_task_id uuid,
  p_note text default null,
  p_photo_path text default null
) returns task_completions
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid text := current_app_user_id();
  t tasks%rowtype;
  today date := store_today();
  dow int := extract(dow from store_now())::int;
  result task_completions%rowtype;
begin
  if uid is null or not is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  select * into t from tasks where id = p_task_id and archived_at is null;
  if not found then
    raise exception 'This task no longer exists.' using errcode = 'P0002';
  end if;

  if not (dow = any (t.days_of_week)) then
    raise exception 'This task is not scheduled for today.';
  end if;

  if t.requires_note and (p_note is null or btrim(p_note) = '') then
    raise exception 'This task needs a note.';
  end if;

  if t.requires_photo and p_photo_path is null then
    raise exception 'This task needs a photo.';
  end if;

  insert into task_completions (
    task_id, completed_by, store_date, scheduled_time_snapshot,
    task_title_snapshot, note, photo_path
  )
  values (
    t.id, uid, today, t.scheduled_time,
    t.title, nullif(btrim(p_note), ''), p_photo_path
  )
  returning * into result;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    uid, 'completion.created', 'task_completion', result.id::text,
    jsonb_build_object('task_id', t.id, 'store_date', today)
  );

  return result;
end;
$$;

create function undo_completion(p_completion_id uuid) returns task_completions
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid text := current_app_user_id();
  c task_completions%rowtype;
  s store_settings%rowtype;
  result task_completions%rowtype;
begin
  if uid is null or not is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  select * into c from task_completions where id = p_completion_id for update;
  if not found then
    raise exception 'This check-off no longer exists.' using errcode = 'P0002';
  end if;

  if c.undone_at is not null then
    raise exception 'This check-off was already undone.';
  end if;

  if not is_admin() then
    if c.completed_by <> uid then
      raise exception 'You can only undo your own check-offs.' using errcode = '42501';
    end if;
    select * into s from store_settings where id = 1;
    if now() > c.completed_at + make_interval(mins => s.undo_minutes) then
      raise exception 'The undo window has closed. Ask the owner to undo it.' using errcode = '42501';
    end if;
  end if;

  update task_completions
     set undone_at = now(), undone_by = uid
   where id = p_completion_id
  returning * into result;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    uid, 'completion.undone', 'task_completion', p_completion_id::text,
    jsonb_build_object('task_id', c.task_id, 'store_date', c.store_date, 'by_admin', is_admin())
  );

  return result;
end;
$$;

create function set_profile_status(p_user_id text, p_status text) returns profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid text := current_app_user_id();
  target profiles%rowtype;
  result profiles%rowtype;
begin
  if not is_admin() then
    raise exception 'Only the owner can change employee access.' using errcode = '42501';
  end if;

  if p_status not in ('pending', 'active', 'deactivated') then
    raise exception 'Unknown status.' using errcode = '22023';
  end if;

  select * into target from profiles where id = p_user_id for update;
  if not found then
    raise exception 'This employee no longer exists.' using errcode = 'P0002';
  end if;

  if target.role = 'admin' and p_status <> 'active' then
    raise exception 'The admin account cannot be deactivated.' using errcode = '42501';
  end if;

  update profiles
     set status = p_status,
         approved_at = case when p_status = 'active' and approved_at is null then now() else approved_at end,
         approved_by = case when p_status = 'active' and approved_at is null then uid else approved_by end
   where id = p_user_id
  returning * into result;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    uid, 'employee.status_changed', 'profile', p_user_id,
    jsonb_build_object('from', target.status, 'to', p_status)
  );

  return result;
end;
$$;

-- Called by the server when a Better Auth user is created or verifies their email.
-- Admin is granted only when the email is verified and matches the private admin_email.
create function create_profile(
  p_user_id text,
  p_email text,
  p_full_name text,
  p_phone text,
  p_email_verified boolean
) returns profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  is_owner boolean;
  result profiles%rowtype;
begin
  is_owner := p_email_verified and exists (
    select 1 from app_private_config c
    where c.key = 'admin_email' and lower(c.value) = lower(p_email)
  );

  insert into profiles (id, full_name, email, phone, role, status, approved_at)
  values (
    p_user_id, p_full_name, lower(p_email), p_phone,
    case when is_owner then 'admin' else 'employee' end,
    case when is_owner then 'active' else 'pending' end,
    case when is_owner then now() else null end
  )
  on conflict (id) do update
     set full_name = excluded.full_name,
         phone = excluded.phone
  returning * into result;

  if is_owner and (result.role <> 'admin' or result.status <> 'active') then
    update profiles
       set role = 'admin', status = 'active', approved_at = coalesce(approved_at, now())
     where id = p_user_id
    returning * into result;
  end if;

  return result;
end;
$$;

-- Lock every function down, then grant only what the app role needs.
revoke all on function
  current_app_user_id(), is_active_user(), is_admin(), store_now(), store_today(),
  record_completion(uuid, text, text), undo_completion(uuid),
  set_profile_status(text, text),
  create_profile(text, text, text, text, boolean)
from public;

grant execute on function
  current_app_user_id(), is_active_user(), is_admin(), store_now(), store_today(),
  record_completion(uuid, text, text), undo_completion(uuid),
  set_profile_status(text, text),
  create_profile(text, text, text, text, boolean)
to app_user;
