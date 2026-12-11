"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DAY_NAMES } from "@/lib/admin/labels";
import { createTask, updateTask } from "@/server/actions/admin-checklists";

export type TaskFormValues = {
  title: string;
  description: string;
  scheduledTime: string; // HH:MM
  daysOfWeek: number[];
  requiresNote: boolean;
  requiresPhoto: boolean;
};

type TaskFormProps =
  | { mode: "create"; checklistId: string; checklistName: string; initial?: undefined }
  | { mode: "edit"; taskId: string; checklistName: string; initial: TaskFormValues };

const EMPTY: TaskFormValues = {
  title: "",
  description: "",
  scheduledTime: "10:00",
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  requiresNote: false,
  requiresPhoto: false,
};

// Used for both new and existing tasks. Changes apply to the live task only. Past check-offs
// keep the time and title they were made with.
export function TaskForm(props: TaskFormProps) {
  const router = useRouter();
  const ids = {
    title: useId(),
    description: useId(),
    time: useId(),
    note: useId(),
    photo: useId(),
  };
  const [values, setValues] = useState<TaskFormValues>(props.initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function setField<K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function toggleDay(day: number) {
    setField(
      "daysOfWeek",
      values.daysOfWeek.includes(day)
        ? values.daysOfWeek.filter((d) => d !== day)
        : [...values.daysOfWeek, day],
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result =
        props.mode === "create"
          ? await createTask({ checklistId: props.checklistId, ...values })
          : await updateTask({ taskId: props.taskId, ...values });
      if (result.ok) {
        toast.success(props.mode === "create" ? "Task added" : "Task saved");
        router.push("/admin/checklists");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-6"
      noValidate
      aria-describedby="task-form-help"
    >
      <p id="task-form-help" className="text-base text-muted-foreground">
        {props.mode === "create"
          ? `This task is added to ${props.checklistName}.`
          : `This task belongs to ${props.checklistName}. Changes apply from the next check-off on.`}
      </p>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.title} className="text-base">
          Title
        </Label>
        <Input
          id={ids.title}
          value={values.title}
          onChange={(e) => setField("title", e.target.value)}
          maxLength={120}
          aria-invalid={error ? true : undefined}
          className="min-h-11 text-lg"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.description} className="text-base">
          Description (optional)
        </Label>
        <textarea
          id={ids.description}
          value={values.description}
          onChange={(e) => setField("description", e.target.value)}
          rows={3}
          maxLength={500}
          className="rounded-lg border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.time} className="text-base">
          Scheduled time
        </Label>
        <Input
          id={ids.time}
          type="time"
          value={values.scheduledTime}
          onChange={(e) => setField("scheduledTime", e.target.value)}
          required
          className="min-h-11 w-44 text-lg"
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-base font-medium">Days</legend>
        <div className="flex flex-wrap gap-2">
          {DAY_NAMES.map((name, day) => {
            const checked = values.daysOfWeek.includes(day);
            return (
              <label
                key={name}
                className={`inline-flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-lg border px-3 text-base font-medium ${
                  checked
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-input bg-background"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggleDay(day)}
                />
                {name}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <label htmlFor={ids.note} className="flex min-h-11 items-center gap-3 text-base">
          <input
            id={ids.note}
            type="checkbox"
            checked={values.requiresNote}
            onChange={(e) => setField("requiresNote", e.target.checked)}
            className="size-5 accent-primary"
          />
          Staff must add a note
        </label>
        <label htmlFor={ids.photo} className="flex min-h-11 items-center gap-3 text-base">
          <input
            id={ids.photo}
            type="checkbox"
            checked={values.requiresPhoto}
            onChange={(e) => setField("requiresPhoto", e.target.checked)}
            className="size-5 accent-primary"
          />
          Staff must attach a photo
        </label>
      </div>

      {error ? (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending} className="min-h-11 px-6 text-base">
          {pending ? "Saving…" : props.mode === "create" ? "Add task" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
