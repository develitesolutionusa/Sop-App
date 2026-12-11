import Link from "next/link";
import { ChecklistSettingsForm } from "@/components/admin/checklist-settings-form";
import { CreateChecklistForm } from "@/components/admin/create-checklist-form";
import { EditTaskLink, TaskArchiveButton } from "@/components/admin/task-archive-button";
import { ReorderButtons } from "@/components/admin/reorder-buttons";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDays, formatTime12 } from "@/lib/admin/labels";
import { listChecklistsWithTasks } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

export default async function ChecklistsPage() {
  const owner = await requireRole("admin");
  const checklists = await listChecklistsWithTasks(owner.id);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Checklists and tasks</h1>
        <p className="text-base text-muted-foreground">
          Staff see the checklists that are shown to them, in this order. Editing a task never
          changes a past check-off.
        </p>
      </div>

      {checklists.length === 0 ? (
        <EmptyState
          title="No checklists yet"
          description="Add a checklist below, then add the tasks it needs."
        />
      ) : null}

      {checklists.map((list, listIndex) => {
        const live = list.tasks.filter((t) => !t.archived);
        const archived = list.tasks.filter((t) => t.archived);
        return (
          <section
            key={list.id}
            aria-labelledby={`checklist-${list.id}`}
            className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 id={`checklist-${list.id}`} className="text-2xl font-semibold tracking-tight">
                  {list.name}
                </h2>
                <p className="text-base text-muted-foreground">
                  {list.isActive ? "Shown to staff" : "Hidden from staff"} · {live.length}{" "}
                  {live.length === 1 ? "task" : "tasks"}
                </p>
              </div>
              <ReorderButtons
                kind="checklist"
                id={list.id}
                name={list.name}
                canMoveUp={listIndex > 0}
                canMoveDown={listIndex < checklists.length - 1}
              />
            </div>

            <ChecklistSettingsForm
              checklistId={list.id}
              initialName={list.name}
              initialActive={list.isActive}
            />

            <div className="flex flex-col gap-3 border-t border-border pt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xl font-semibold">Tasks</h3>
                <Link
                  href={`/admin/tasks/new?checklist=${list.id}`}
                  className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-base font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Add task to {list.name}
                </Link>
              </div>

              {live.length === 0 ? (
                <p className="text-base text-muted-foreground">No tasks yet. Add the first one.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {live.map((task, taskIndex) => (
                    <li
                      key={task.id}
                      className="flex flex-col gap-3 rounded-xl border border-border/70 bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-lg font-medium">{task.title}</p>
                        <p className="text-base text-muted-foreground">
                          {formatTime12(task.scheduledTime)} · {formatDays(task.daysOfWeek)}
                          {task.requiresNote ? " · note required" : ""}
                          {task.requiresPhoto ? " · photo required" : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ReorderButtons
                          kind="task"
                          id={task.id}
                          name={task.title}
                          canMoveUp={taskIndex > 0}
                          canMoveDown={taskIndex < live.length - 1}
                        />
                        <EditTaskLink taskId={task.id} title={task.title} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {archived.length > 0 ? (
                <details className="rounded-xl border border-dashed border-border p-4">
                  <summary className="min-h-11 cursor-pointer text-base font-medium">
                    Archived tasks ({archived.length})
                  </summary>
                  <ul className="mt-3 flex flex-col gap-3">
                    {archived.map((task) => (
                      <li
                        key={task.id}
                        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p className="text-base text-muted-foreground">
                          {task.title} · {formatTime12(task.scheduledTime)}
                        </p>
                        <TaskArchiveButton taskId={task.id} title={task.title} archived />
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          </section>
        );
      })}

      <section
        aria-labelledby="add-checklist-heading"
        className="flex flex-col gap-4 border-t border-border pt-8"
      >
        <h2 id="add-checklist-heading" className="text-2xl font-semibold tracking-tight">
          Add a checklist
        </h2>
        <CreateChecklistForm />
      </section>
    </main>
  );
}
