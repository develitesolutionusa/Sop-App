import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TaskForm } from "@/components/admin/task-form";
import { getChecklistName } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

type SearchParams = Promise<{ checklist?: string }>;

export default async function NewTaskPage({ searchParams }: { searchParams: SearchParams }) {
  const owner = await requireRole("admin");
  const { checklist } = await searchParams;
  const parsed = z.uuid().safeParse(checklist);
  if (!parsed.success) notFound();

  const name = await getChecklistName(owner.id, parsed.data);
  if (!name) notFound();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 py-8 sm:px-8">
      <Link
        href="/admin/checklists"
        className="text-base font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to checklists
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">Add a task</h1>
      <TaskForm mode="create" checklistId={parsed.data} checklistName={name} />
    </main>
  );
}
