"use client";

import { formatInTimeZone } from "date-fns-tz";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/employee/status-badge";
import type { BoardTask } from "@/server/queries/board";

type TaskRowProps = {
  task: BoardTask;
  timezone: string;
  canUndo: boolean;
  onMarkDone: () => void;
  onUndo: () => void;
};

// One task on the board. Touch targets are at least 44px high for tablet use.
export function TaskRow({ task, timezone, canUndo, onMarkDone, onUndo }: TaskRowProps) {
  const done = task.completion !== null;
  const pending = task.completion?.id === "pending";

  return (
    <article
      aria-label={task.title}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-1 gap-4">
        <time className="w-20 shrink-0 pt-1 text-lg font-semibold tabular-nums text-muted-foreground">
          {task.scheduledTime}
        </time>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-xl font-semibold leading-snug">{task.title}</h3>
          {task.description ? (
            <p className="text-base text-muted-foreground">{task.description}</p>
          ) : null}
          {done && task.completion ? (
            <p className="flex items-center gap-2 text-base text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
              {pending
                ? "Saving…"
                : `Done by ${task.completion.completedByName} at ${formatInTimeZone(
                    new Date(task.completion.completedAt),
                    timezone,
                    "h:mm a",
                  )}`}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <StatusBadge status={task.status} />
        {done ? (
          canUndo && !pending ? (
            <Button
              variant="outline"
              className="min-h-11 px-4 text-base"
              onClick={onUndo}
              aria-label={`Undo ${task.title}`}
            >
              Undo
            </Button>
          ) : null
        ) : (
          <Button
            className="min-h-11 px-5 text-base"
            onClick={onMarkDone}
            aria-label={`Mark done: ${task.title}`}
          >
            Mark done
          </Button>
        )}
      </div>
    </article>
  );
}
