-- Phase 5: admin management.
--
-- 1. Every admin change to checklists, tasks, settings and employee names is written to
--    audit_log by a trigger, so a direct table write cannot skip the audit trail.
-- 2. Approval, rejection, deactivation and reactivation each get their own audit action.
-- 3. Reordering runs in one function, so the order stays distinct and is never half-applied.

-- Audit for direct admin edits -------------------------------------------------------------

create function audit_row_change() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid text := current_app_user_id();
  entity_name text;
  action_name text;
  row_id text;
begin
  if TG_TABLE_NAME = 'store_settings' then
    entity_name := 'settings';
    row_id := NEW.id::text;
    action_name := 'settings.updated';
  elsif TG_TABLE_NAME = 'checklists' then
    entity_name := 'checklist';
    row_id := NEW.id::text;
    if TG_OP = 'INSERT' then
      action_name := 'checklist.created';
    elsif OLD.is_active is distinct from NEW.is_active then
      action_name := case when NEW.is_active then 'checklist.enabled' else 'checklist.disabled' end;
    else
      action_name := 'checklist.updated';
    end if;
  elsif TG_TABLE_NAME = 'tasks' then
    entity_name := 'task';
    row_id := NEW.id::text;
    if TG_OP = 'INSERT' then
      action_name := 'task.created';
    elsif OLD.archived_at is null and NEW.archived_at is not null then
      action_name := 'task.archived';
    elsif OLD.archived_at is not null and NEW.archived_at is null then
      action_name := 'task.restored';
    elsif (to_jsonb(OLD) - 'sort_order' - 'updated_at') = (to_jsonb(NEW) - 'sort_order' - 'updated_at') then
      action_name := 'task.reordered';
    else
      action_name := 'task.updated';
    end if;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    uid, action_name, entity_name, row_id,
    case when TG_OP = 'INSERT'
      then jsonb_build_object('after', to_jsonb(NEW))
      else jsonb_build_object('before', to_jsonb(OLD), 'after', to_jsonb(NEW))
    end
  );

  return NEW;
end;
$$;

create function audit_profile_change() returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    current_app_user_id(), 'employee.updated', 'profile', NEW.id,
    jsonb_build_object(
      'before', jsonb_build_object('full_name', OLD.full_name, 'phone', OLD.phone),
      'after', jsonb_build_object('full_name', NEW.full_name, 'phone', NEW.phone)
    )
  );
  return NEW;
end;
$$;

create trigger checklists_audit
  after insert or update on checklists
  for each row execute function audit_row_change();

create trigger tasks_audit
  after insert or update on tasks
  for each row execute function audit_row_change();

create trigger store_settings_audit
  after update on store_settings
  for each row execute function audit_row_change();

create trigger profiles_audit
  after update of full_name, phone on profiles
  for each row
  when (old.full_name is distinct from new.full_name or old.phone is distinct from new.phone)
  execute function audit_profile_change();

-- Employee access ------------------------------------------------------------------------

-- Replaces the 0004 version. Same checks, plus a named audit action for each change and
-- a stop on pointless or invalid transitions.
create or replace function set_profile_status(p_user_id text, p_status text) returns profiles
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid text := current_app_user_id();
  target profiles%rowtype;
  result profiles%rowtype;
  action_name text;
begin
  if not is_admin() then
    raise exception 'Only the owner can change employee access.' using errcode = '42501';
  end if;

  if p_status not in ('active', 'deactivated') then
    raise exception 'Choose approve, reject, deactivate or reactivate.' using errcode = '22023';
  end if;

  select * into target from profiles where id = p_user_id for update;
  if not found then
    raise exception 'This employee no longer exists.' using errcode = 'P0002';
  end if;

  if target.role = 'admin' and p_status <> 'active' then
    raise exception 'The owner account cannot be deactivated.' using errcode = '42501';
  end if;

  if target.status = p_status then
    raise exception 'This account is already %.', p_status;
  end if;

  action_name := case
    when target.status = 'pending' and p_status = 'active' then 'employee.approved'
    when target.status = 'pending' and p_status = 'deactivated' then 'employee.rejected'
    when p_status = 'deactivated' then 'employee.deactivated'
    else 'employee.reactivated'
  end;

  update profiles
     set status = p_status,
         approved_at = case when p_status = 'active' and approved_at is null then now() else approved_at end,
         approved_by = case when p_status = 'active' and approved_at is null then uid else approved_by end
   where id = p_user_id
  returning * into result;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (
    uid, action_name, 'profile', p_user_id,
    jsonb_build_object('from', target.status, 'to', p_status)
  );

  return result;
end;
$$;

-- Ordering -------------------------------------------------------------------------------

-- Moves a task one place up or down inside its checklist. Every active sibling is renumbered
-- in steps of 10, so sort_order values are distinct afterwards.
create function move_task(p_task_id uuid, p_direction text) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  t tasks%rowtype;
  ids uuid[];
  idx int;
  other int;
  tmp uuid;
  i int;
begin
  if not is_admin() then
    raise exception 'Only the owner can change tasks.' using errcode = '42501';
  end if;
  if p_direction not in ('up', 'down') then
    raise exception 'Unknown direction.' using errcode = '22023';
  end if;

  select * into t from tasks where id = p_task_id and archived_at is null;
  if not found then
    raise exception 'This task no longer exists.' using errcode = 'P0002';
  end if;

  select array_agg(x.id order by x.sort_order, x.created_at, x.id) into ids
    from tasks x
   where x.checklist_id = t.checklist_id and x.archived_at is null;

  idx := array_position(ids, p_task_id);
  other := case when p_direction = 'up' then idx - 1 else idx + 1 end;
  if other < 1 or other > array_length(ids, 1) then
    return;
  end if;

  tmp := ids[idx];
  ids[idx] := ids[other];
  ids[other] := tmp;

  for i in 1..array_length(ids, 1) loop
    update tasks set sort_order = i * 10 where id = ids[i] and sort_order <> i * 10;
  end loop;
end;
$$;

create function move_checklist(p_checklist_id uuid, p_direction text) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c checklists%rowtype;
  ids uuid[];
  idx int;
  other int;
  tmp uuid;
  i int;
begin
  if not is_admin() then
    raise exception 'Only the owner can change checklists.' using errcode = '42501';
  end if;
  if p_direction not in ('up', 'down') then
    raise exception 'Unknown direction.' using errcode = '22023';
  end if;

  select * into c from checklists where id = p_checklist_id;
  if not found then
    raise exception 'This checklist no longer exists.' using errcode = 'P0002';
  end if;

  select array_agg(x.id order by x.sort_order, x.created_at, x.id) into ids from checklists x;

  idx := array_position(ids, p_checklist_id);
  other := case when p_direction = 'up' then idx - 1 else idx + 1 end;
  if other < 1 or other > array_length(ids, 1) then
    return;
  end if;

  tmp := ids[idx];
  ids[idx] := ids[other];
  ids[other] := tmp;

  for i in 1..array_length(ids, 1) loop
    update checklists set sort_order = i * 10 where id = ids[i] and sort_order <> i * 10;
  end loop;
end;
$$;

revoke all on function
  move_task(uuid, text), move_checklist(uuid, text)
from public;

grant execute on function
  move_task(uuid, text), move_checklist(uuid, text)
to app_user;
