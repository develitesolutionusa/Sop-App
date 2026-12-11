-- Owner can delete a task or a checklist. A delete is refused when a check-off exists, because
-- that check-off must stay in the reports. Every delete is written to audit_log.

create function delete_task(p_task_id uuid) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  t tasks%rowtype;
begin
  if not is_admin() then
    raise exception 'Only the owner can delete tasks.' using errcode = '42501';
  end if;

  select * into t from tasks where id = p_task_id;
  if not found then
    raise exception 'This task no longer exists.' using errcode = 'P0002';
  end if;

  if exists (select 1 from task_completions where task_id = p_task_id) then
    raise exception 'This task has check-offs, so it cannot be deleted. Its history must stay in the reports.'
      using errcode = 'P0001';
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (current_app_user_id(), 'task.deleted', 'task', p_task_id::text,
          jsonb_build_object('before', to_jsonb(t)));

  delete from tasks where id = p_task_id;
end;
$$;

create function delete_checklist(p_checklist_id uuid) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  c checklists%rowtype;
begin
  if not is_admin() then
    raise exception 'Only the owner can delete checklists.' using errcode = '42501';
  end if;

  select * into c from checklists where id = p_checklist_id;
  if not found then
    raise exception 'This checklist no longer exists.' using errcode = 'P0002';
  end if;

  if exists (
    select 1
      from task_completions tc
      join tasks t on t.id = tc.task_id
     where t.checklist_id = p_checklist_id
  ) then
    raise exception 'This checklist has check-offs, so it cannot be deleted. Its history must stay in the reports.'
      using errcode = 'P0001';
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (current_app_user_id(), 'checklist.deleted', 'checklist', p_checklist_id::text,
          jsonb_build_object('before', to_jsonb(c),
                             'tasks', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
                                         from tasks t where t.checklist_id = p_checklist_id)));

  delete from tasks where checklist_id = p_checklist_id;
  delete from checklists where id = p_checklist_id;
end;
$$;

revoke all on function delete_task(uuid), delete_checklist(uuid) from public;
grant execute on function delete_task(uuid), delete_checklist(uuid) to app_user;
