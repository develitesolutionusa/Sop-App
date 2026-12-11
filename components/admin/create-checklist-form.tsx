"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createChecklist } from "@/server/actions/admin-checklists";

// Adds a checklist at the end of the list. Its tasks are added afterwards.
export function CreateChecklistForm() {
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createChecklist({ name });
      if (result.ok) {
        toast.success("Checklist added");
        setName("");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 sm:flex-row sm:items-end" noValidate>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Label htmlFor={id} className="text-base">
          New checklist name
        </Label>
        <Input
          id={id}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="For example, Weekend opening"
          aria-invalid={error ? true : undefined}
          className="min-h-11 text-base"
        />
      </div>
      <Button type="submit" disabled={pending} className="min-h-11 px-5 text-base">
        {pending ? "Adding…" : "Add checklist"}
      </Button>
      {error ? (
        <p role="alert" className="text-base text-destructive sm:basis-full">
          {error}
        </p>
      ) : null}
    </form>
  );
}
