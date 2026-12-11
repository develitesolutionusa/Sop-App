"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateChecklist } from "@/server/actions/admin-checklists";

type ChecklistSettingsFormProps = {
  checklistId: string;
  initialName: string;
  initialActive: boolean;
};

// Rename a checklist or turn it on and off. A turned-off checklist is hidden from staff,
// and its past check-offs stay in the reports.
export function ChecklistSettingsForm({
  checklistId,
  initialName,
  initialActive,
}: ChecklistSettingsFormProps) {
  const router = useRouter();
  const ids = { name: useId(), active: useId() };
  const [name, setName] = useState(initialName);
  const [active, setActive] = useState(initialActive);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateChecklist({ checklistId, name, isActive: active });
      if (result.ok) {
        toast.success("Checklist saved");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 sm:flex-row sm:items-end" noValidate>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Label htmlFor={ids.name} className="text-base">
          Checklist name
        </Label>
        <Input
          id={ids.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? true : undefined}
          className="min-h-11 text-base"
        />
      </div>
      <label htmlFor={ids.active} className="flex min-h-11 items-center gap-3 text-base">
        <input
          id={ids.active}
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-5 accent-primary"
        />
        Show to staff
      </label>
      <Button type="submit" disabled={pending} className="min-h-11 px-5 text-base">
        {pending ? "Saving…" : "Save checklist"}
      </Button>
      {error ? (
        <p role="alert" className="text-base text-destructive sm:basis-full">
          {error}
        </p>
      ) : null}
    </form>
  );
}
