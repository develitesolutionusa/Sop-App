-- Checklists can be archived instead of deleted. Archiving hides the checklist (and its tasks)
-- from staff, but keeps every task and past check-off so reports stay correct. Restoring brings
-- it back in its previous position.

alter table checklists add column archived_at timestamptz null;

-- Audit trigger: adds 'checklist.archived' and 'checklist.restored'. Other branches are unchanged.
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
    elsif OLD.archived_at is null and NEW.archived_at is not null then
      action_name := 'checklist.archived';
    elsif OLD.archived_at is not null and NEW.archived_at is null then
      action_name := 'checklist.restored';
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

-- Reordering ignores archived checklists, and an archived checklist cannot be moved.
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

  select * into c from checklists where id = p_checklist_id and archived_at is null;
  if not found then
    raise exception 'This checklist is archived or no longer exists.' using errcode = 'P0002';
  end if;

  select array_agg(x.id order by x.sort_order, x.created_at, x.id) into ids
    from checklists x where x.archived_at is null;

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
