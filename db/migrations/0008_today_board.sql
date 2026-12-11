-- Today's check-offs for every active employee. Employees cannot read other users'
-- profiles under RLS, so the name lookup happens here, limited to today's active
-- (not undone) completions and the minimum columns the board needs.
create function list_todays_completions()
returns table (
  id uuid,
  task_id uuid,
  completed_by text,
  completed_by_name text,
  completed_at timestamptz
)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select c.id, c.task_id, c.completed_by, p.full_name, c.completed_at
    from task_completions c
    join profiles p on p.id = c.completed_by
   where is_active_user()
     and c.store_date = store_today()
     and c.undone_at is null
   order by c.completed_at
$$;

revoke all on function list_todays_completions() from public;
grant execute on function list_todays_completions() to app_user;
