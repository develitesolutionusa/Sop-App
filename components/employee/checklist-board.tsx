"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { markTaskDone, undoCompletion } from "@/server/actions/completions";
import type { BoardChecklist, BoardTask, TodayBoard } from "@/server/queries/board";
import { ProgressRing } from "@/components/employee/progress-ring";
import { TaskRow } from "@/components/employee/task-row";
import { MarkDoneDialog } from "@/components/employee/mark-done-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { uploadCompletionPhoto } from "@/lib/storage/upload-client";

const REFRESH_MS = 15_000;

type OptimisticAction =
  | { type: "done"; taskId: string; byId: string; byName: string; note: string }
  | { type: "undo"; taskId: string };

// Applies a change to the screen before the server replies. If the server call fails, the
// board is reloaded from the server, which removes the optimistic change.
function applyOptimistic(board: TodayBoard, action: OptimisticAction): TodayBoard {
  return {
    ...board,
    checklists: board.checklists.map((checklist) => ({
      ...checklist,
      tasks: checklist.tasks.map((task) => {
        if (task.id !== action.taskId) return task;
        if (action.type === "done") {
          return {
            ...task,
            status:
              task.status === "missed"
                ? "late"
                : task.status === "pending"
                  ? "on_time"
                  : task.status,
            completion: {
              id: "pending",
              completedById: action.byId,
              completedByName: action.byName,
              completedAt: new Date().toISOString(),
            },
          };
        }
        return { ...task, completion: null, status: "pending" };
      }),
    })),
  };
}

// Whether the viewer can undo a check-off themselves: their own, and only within the window.
function canUndoOwn(task: BoardTask, viewerId: string, undoMinutes: number): boolean {
  if (!task.completion || task.completion.completedById !== viewerId) return false;
  const ageMs = Date.now() - new Date(task.completion.completedAt).getTime();
  return ageMs <= undoMinutes * 60_000;
}

export function ChecklistBoard({
  board,
  viewerId,
  viewerName,
}: {
  board: TodayBoard;
  viewerId: string;
  viewerName: string;
}) {
  const router = useRouter();
  const [optimistic, addOptimistic] = useOptimistic(board, applyOptimistic);
  const [selected, setSelected] = useState<BoardTask | null>(null);
  const [isPending, startTransition] = useTransition();

  // Keeps the board current while the screen stays open. Other tablets' check-offs appear here.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [router]);

  const allTasks = optimistic.checklists.flatMap((checklist) => checklist.tasks);
  const totalDone = allTasks.filter((task) => task.completion).length;

  // Uploads the photo first (when the task needs one). If the upload fails, the sheet stays open
  // with the employee's choices, so nothing is lost and they can try again.
  function confirmDone(task: BoardTask, note: string, photo: File | null) {
    startTransition(async () => {
      let photoPath: string | undefined;
      if (photo) {
        const upload = await uploadCompletionPhoto(task.id, photo);
        if (!upload.ok) {
          toast.error(upload.message);
          return;
        }
        photoPath = upload.photoPath;
      }

      setSelected(null);
      addOptimistic({ type: "done", taskId: task.id, byId: viewerId, byName: viewerName, note });
      const result = await markTaskDone({ taskId: task.id, note: note || undefined, photoPath });
      if (result.ok) {
        toast.success(`${task.title} marked done`);
      } else {
        toast.error(result.message);
      }
      router.refresh();
    });
  }

  function undo(task: BoardTask) {
    if (!task.completion || task.completion.id === "pending") return;
    const completionId = task.completion.id;
    startTransition(async () => {
      addOptimistic({ type: "undo", taskId: task.id });
      const result = await undoCompletion({ completionId });
      if (result.ok) {
        toast.success(`${task.title} is open again`);
      } else {
        toast.error(result.message);
      }
      router.refresh();
    });
  }

  if (optimistic.checklists.length === 0) {
    return (
      <EmptyState
        title="No checklists yet"
        description="The owner has not added any checklists. Check back once they are set up."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="text-lg text-muted-foreground" aria-live="polite">
        {totalDone} of {allTasks.length} tasks done today
      </p>
      {optimistic.checklists.map((checklist: BoardChecklist) => {
        const done = checklist.tasks.filter((task) => task.completion).length;
        return (
          <section
            key={checklist.id}
            aria-labelledby={`checklist-${checklist.id}`}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id={`checklist-${checklist.id}`}
                className="text-2xl font-semibold tracking-tight"
              >
                {checklist.name}
              </h2>
              <ProgressRing done={done} total={checklist.tasks.length} />
            </div>
            {checklist.tasks.length === 0 ? (
              <EmptyState
                title="Nothing scheduled today"
                description="No tasks in this checklist are due today."
              />
            ) : (
              <ul className="flex flex-col gap-3">
                {checklist.tasks.map((task) => (
                  <li key={task.id}>
                    <TaskRow
                      task={task}
                      timezone={board.timezone}
                      canUndo={canUndoOwn(task, viewerId, board.undoMinutes)}
                      onMarkDone={() => setSelected(task)}
                      onUndo={() => undo(task)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <MarkDoneDialog
        task={selected}
        busy={isPending}
        onCancel={() => setSelected(null)}
        onConfirm={(note, photo) => selected && confirmDone(selected, note, photo)}
      />
    </div>
  );
}
