"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteChecklist, deleteTask } from "@/server/actions/admin-checklists";

type DeleteItemButtonProps = {
  kind: "checklist" | "task";
  id: string;
  name: string;
};

// Permanently deletes a checklist or task after confirmation. The server refuses the delete if
// the item has check-offs, so report history is never lost.
export function DeleteItemButton({ kind, id, name }: DeleteItemButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    const what = kind === "checklist" ? "checklist and all its tasks" : "task";
    if (!window.confirm(`Delete the ${what} "${name}"? This cannot be undone.`)) return;
    startTransition(async () => {
      const result =
        kind === "checklist"
          ? await deleteChecklist({ checklistId: id })
          : await deleteTask({ taskId: id });
      if (result.ok) {
        toast.success(kind === "checklist" ? "Checklist deleted" : "Task deleted");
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
      size="icon"
      disabled={pending}
      onClick={remove}
      className="size-11 text-destructive"
      aria-label={`Delete ${name}`}
      title="Delete"
    >
      <Trash2 aria-hidden="true" className="size-5" />
    </Button>
  );
}
