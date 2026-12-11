"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PhotoPicker } from "@/components/employee/photo-picker";
import type { BoardTask } from "@/server/queries/board";

type MarkDoneDialogProps = {
  task: BoardTask | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (note: string, photo: File | null) => void;
};

// Confirm sheet for "Mark done". Uses the native dialog element, so focus is trapped and
// Escape closes it without extra code.
export function MarkDoneDialog({ task, busy, onCancel, onConfirm }: MarkDoneDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const noteId = useId();
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (task && !dialog.open) {
      setNote("");
      setPhoto(null);
      setError(null);
      setPhotoError(null);
      dialog.showModal();
    } else if (!task && dialog.open) {
      dialog.close();
    }
  }, [task]);

  if (!task) {
    return <dialog ref={ref} aria-labelledby={noteId} className="hidden" onClose={onCancel} />;
  }

  function submit() {
    if (!task || busy) return;
    const trimmed = note.trim();
    if (task.requiresNote && trimmed === "") {
      setError("Add a note to finish this task.");
      return;
    }
    if (task.requiresPhoto && photo === null) {
      setPhotoError("Take or choose a photo to finish this task.");
      return;
    }
    onConfirm(trimmed, photo);
  }

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      className="m-auto w-[min(92vw,32rem)] rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-xl backdrop:bg-foreground/40"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">Mark done at {task.scheduledTime}</p>
          <h2 className="text-2xl font-semibold tracking-tight">{task.title}</h2>
          {task.description ? (
            <p className="text-base text-muted-foreground">{task.description}</p>
          ) : null}
        </div>

        {task.requiresNote ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor={noteId} className="text-base">
              Note (required)
            </Label>
            <textarea
              id={noteId}
              value={note}
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={500}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${noteId}-error` : undefined}
              className="rounded-lg border border-input bg-background p-3 text-base focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            />
            {error ? (
              <p id={`${noteId}-error`} role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}

        {task.requiresPhoto ? (
          <PhotoPicker
            file={photo}
            error={photoError}
            disabled={busy}
            required={task.requiresPhoto}
            onChange={(next) => {
              setPhoto(next);
              if (next) setPhotoError(null);
            }}
            onError={setPhotoError}
          />
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            className="min-h-11 px-5 text-base"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            className="min-h-11 px-6 text-base"
            disabled={busy}
            aria-busy={busy}
            onClick={submit}
          >
            {busy ? "Saving…" : "Mark done"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
