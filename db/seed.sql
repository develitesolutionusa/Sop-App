-- Default checklists and tasks from AGENTS.md section 1.4.
-- Runs only when there are no checklists yet, so re-running is safe.

do $$
declare
  opening_id uuid;
  closing_id uuid;
begin
  if exists (select 1 from checklists) then
    return;
  end if;

  insert into checklists (name, sort_order) values ('Opening', 1) returning id into opening_id;
  insert into checklists (name, sort_order) values ('Closing', 2) returning id into closing_id;

  insert into tasks (checklist_id, title, scheduled_time, sort_order) values
    (opening_id, 'Check lock stays open', '10:30', 1),
    (opening_id, 'Check open sign both sides', '10:30', 2),
    (opening_id, 'Check missed calls and follow up', '10:30', 3),
    (opening_id, 'Check pre-orders and tell the chef', '10:30', 4),
    (opening_id, 'Check water', '10:45', 5),
    (opening_id, 'Check tissues', '10:45', 6),
    (opening_id, 'Check floor and tables', '10:45', 7),
    (opening_id, 'Water plants', '10:45', 8),
    (opening_id, 'Send deals in group', '11:00', 9),
    (opening_id, 'Prepare appetizers', '11:10', 10),
    (opening_id, 'Check floor and tables again', '11:30', 11),
    (opening_id, 'Close curtains for sunlight', '14:00', 12),
    (opening_id, 'Open curtains', '16:00', 13);

  insert into tasks (checklist_id, title, scheduled_time, sort_order) values
    (closing_id, 'Check floor tables for cleaning', '22:30', 1),
    (closing_id, 'Check back door', '22:30', 2),
    (closing_id, 'Turn off open sign', '22:30', 3),
    (closing_id, 'Pack appetizers', '22:40', 4),
    (closing_id, 'Unplug tea and appetizer machines', '22:45', 5),
    (closing_id, 'Count cash and send to boss', '22:47', 6),
    (closing_id, 'Store food in freezer', '22:50', 7),
    (closing_id, 'Check tomorrow''s pre-orders and send in group', '22:55', 8),
    (closing_id, 'Turn off all lights', '22:56', 9),
    (closing_id, 'Close door and check lock', '23:00', 10);
end;
$$;
