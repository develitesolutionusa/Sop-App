import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TaskArchiveButton } from "@/components/admin/task-archive-button";
import { TaskForm } from "@/components/admin/task-form";
import { getChecklistName, getTask } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

type Params = Promise<{ id: string }>;

export default async function EditTaskPage({ params }: { params: Params }) {
  const owner = await requireRole("admin");
  const { id } = await params;
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) notFound();

  const task = await getTask(owner.id, parsed.data);
  if (!task) notFound();
  const checklistName = (await getChecklistName(owner.id, task.checklistId)) ?? "this checklist";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-8 sm:px-8">
      <Link
        href="/admin/checklists"
        className="text-base font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to checklists
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">Edit task</h1>

      {task.archived ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-dashed border-border p-6">
          <p className="text-base">
            This task is archived, so staff cannot see it. Restore it to make changes.
          </p>
          <div>
            <TaskArchiveButton taskId={task.id} title={task.title} archived />
          </div>
        </div>
      ) : (
        <>
          <TaskForm
            mode="edit"
            taskId={task.id}
            checklistName={checklistName}
            initial={{
              title: task.title,
              description: task.description ?? "",
              scheduledTime: task.scheduledTime,
              daysOfWeek: task.daysOfWeek,
              requiresNote: task.requiresNote,
              requiresPhoto: task.requiresPhoto,
            }}
          />
          <div className="flex flex-col gap-3 border-t border-border pt-6">
            <p className="text-base text-muted-foreground">
              Archiving hides the task from staff. Its past check-offs stay in every report.
            </p>
            <div>
              <TaskArchiveButton taskId={task.id} title={task.title} archived={false} />
            </div>
          </div>
        </>
      )}
    </main>
  );
}
