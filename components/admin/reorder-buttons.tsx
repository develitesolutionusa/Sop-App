"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { moveChecklist, moveTask } from "@/server/actions/admin-checklists";

type ReorderButtonsProps = {
  kind: "checklist" | "task";
  id: string;
  name: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
};

// Moves an item one place up or down. Buttons are used instead of drag so the same control
// works with touch, a keyboard and a screen reader.
export function ReorderButtons({ kind, id, name, canMoveUp, canMoveDown }: ReorderButtonsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function move(direction: "up" | "down") {
    startTransition(async () => {
      const result =
        kind === "checklist"
          ? await moveChecklist({ id, direction })
          : await moveTask({ id, direction });
      if (result.ok) {
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 min-w-11 px-3"
        disabled={pending || !canMoveUp}
        onClick={() => move("up")}
        aria-label={`Move ${name} up`}
      >
        Up
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 min-w-11 px-3"
        disabled={pending || !canMoveDown}
        onClick={() => move("down")}
        aria-label={`Move ${name} down`}
      >
        Down
      </Button>
    </div>
  );
}
