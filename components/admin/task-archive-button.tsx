"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setTaskArchived } from "@/server/actions/admin-checklists";

type TaskArchiveButtonProps = {
  taskId: string;
  title: string;
  archived: boolean;
};

// Archive hides a task from staff and keeps it in every past report. Restore brings it back.
export function TaskArchiveButton({ taskId, title, archived }: TaskArchiveButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setTaskArchived({ taskId }, !archived);
      if (result.ok) {
        toast.success(archived ? "Task restored" : "Task archived");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={toggle}
      className="min-h-11 px-4 text-base"
      aria-label={archived ? `Restore ${title}` : `Archive ${title}`}
    >
      {archived ? "Restore task" : "Archive task"}
    </Button>
  );
}

export function EditTaskLink({ taskId, title }: { taskId: string; title: string }) {
  return (
    <Link
      href={`/admin/tasks/${taskId}`}
      aria-label={`Edit ${title}`}
      className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-primary underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      Edit
    </Link>
  );
}
