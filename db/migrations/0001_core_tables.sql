-- Core application tables.
-- Better Auth creates its own "user" table in Phase 3. profiles.id becomes a
-- foreign key to "user"(id) in the Phase 3 migration.

create table store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'My Store',
  timezone text not null default 'America/Chicago',
  grace_minutes int not null default 15 check (grace_minutes >= 0),
  undo_minutes int not null default 2 check (undo_minutes >= 0),
  updated_at timestamptz not null default now()
);

insert into store_settings (id) values (1);

create table profiles (
  id text primary key,
  full_name text not null,
  email text not null unique,
  phone text,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  status text not null default 'pending' check (status in ('pending', 'active', 'deactivated')),
  avatar_url text,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by text references profiles (id)
);

create table checklists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references checklists (id),
  title text not null,
  description text,
  scheduled_time time not null,
  days_of_week int[] not null default '{0,1,2,3,4,5,6}'
    check (cardinality(days_of_week) > 0 and days_of_week <@ array[0,1,2,3,4,5,6]),
  requires_note boolean not null default false,
  requires_photo boolean not null default false,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_checklist_sort_idx on tasks (checklist_id, sort_order);

create table task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks (id),
  completed_by text not null references profiles (id),
  store_date date not null,
  scheduled_time_snapshot time not null,
  task_title_snapshot text not null,
  completed_at timestamptz not null default now(),
  note text,
  photo_path text,
  undone_at timestamptz,
  undone_by text references profiles (id),
  check (undone_at is null or undone_by is not null)
);

-- One active check-off per task per store day. Undone rows are kept for the record.
create unique index task_completions_one_active_per_day
  on task_completions (task_id, store_date)
  where undone_at is null;

create index task_completions_store_date_idx on task_completions (store_date);

create table audit_log (
  id bigserial primary key,
  actor_id text references profiles (id),
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Server-only settings (for example the admin email). The app role gets no access.
create table app_private_config (
  key text primary key,
  value text not null
);
