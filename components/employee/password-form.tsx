"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "@/server/actions/profile";

// Changes the password through the server, which checks the current one and signs out
// other sessions. Inputs are cleared on success.
export function PasswordForm() {
  const ids = { current: useId(), next: useId(), confirm: useId() };
  const [values, setValues] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function update(key: keyof typeof values, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await changePassword(values);
      if (result.ok) {
        setValues({ currentPassword: "", newPassword: "", confirmPassword: "" });
        toast.success("Password changed. Other devices have been signed out.");
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.current} className="text-base">
          Current password
        </Label>
        <Input
          id={ids.current}
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={(e) => update("currentPassword", e.target.value)}
          className="min-h-11 text-base"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.next} className="text-base">
          New password
        </Label>
        <Input
          id={ids.next}
          type="password"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={(e) => update("newPassword", e.target.value)}
          aria-describedby={`${ids.next}-hint`}
          className="min-h-11 text-base"
        />
        <p id={`${ids.next}-hint`} className="text-sm text-muted-foreground">
          At least 10 characters, with a letter and a number.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.confirm} className="text-base">
          Confirm new password
        </Label>
        <Input
          id={ids.confirm}
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(e) => update("confirmPassword", e.target.value)}
          className="min-h-11 text-base"
        />
      </div>
      {error ? (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending} className="min-h-11 px-6 text-base">
          {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
