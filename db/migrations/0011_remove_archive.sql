-- Removes the archive feature. Checklists and tasks can no longer be archived or restored, so
-- the archived_at columns go. Migration 0010 and the task archive from Phase 5 are undone here.
-- No rows were archived when this ran, so no data is lost.

-- Staff can read every active task again (no archive filter).
drop policy tasks_read on tasks;
create policy tasks_read on tasks for select to app_user
  using (is_admin() or is_active_user());

-- Audit trigger without the archive branches.
create or replace function audit_row_change() returns trigger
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

-- Completions can be recorded for any task that exists.
create or replace function record_completion(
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

  select * into t from tasks where id = p_task_id;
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

-- Moves a task one place up or down inside its checklist, renumbering siblings in steps of 10.
create or replace function move_task(p_task_id uuid, p_direction text) returns void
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

  select * into t from tasks where id = p_task_id;
  if not found then
    raise exception 'This task no longer exists.' using errcode = 'P0002';
  end if;

  select array_agg(x.id order by x.sort_order, x.created_at, x.id) into ids
    from tasks x
   where x.checklist_id = t.checklist_id;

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

-- Moves a checklist one place up or down, renumbering all checklists in steps of 10.
create or replace function move_checklist(p_checklist_id uuid, p_direction text) returns void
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

alter table tasks drop column archived_at;
alter table checklists drop column archived_at;
