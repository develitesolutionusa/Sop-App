"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateEmployee } from "@/server/actions/admin-employees";

type EmployeeEditFormProps = {
  userId: string;
  initialName: string;
  initialPhone: string | null;
  email: string;
};

// The owner can change name and phone. Email and role are not editable here.
export function EmployeeEditForm({
  userId,
  initialName,
  initialPhone,
  email,
}: EmployeeEditFormProps) {
  const router = useRouter();
  const ids = { name: useId(), phone: useId(), email: useId() };
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateEmployee({ userId, fullName: name, phone });
      if (result.ok) {
        toast.success("Details saved");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.name} className="text-base">
          Full name
        </Label>
        <Input
          id={ids.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? true : undefined}
          className="min-h-11 text-base"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.phone} className="text-base">
          Phone (optional)
        </Label>
        <Input
          id={ids.phone}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          className="min-h-11 text-base"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.email} className="text-base">
          Email
        </Label>
        <Input id={ids.email} value={email} readOnly disabled className="min-h-11 text-base" />
      </div>
      {error ? (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending} className="min-h-11 px-6 text-base">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
