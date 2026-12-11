"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { changeEmployeeStatus } from "@/server/actions/admin-employees";

type EmployeeStatusActionsProps = {
  userId: string;
  name: string;
  role: "admin" | "employee";
  status: "pending" | "active" | "deactivated";
};

type Action = "approve" | "reject" | "deactivate" | "reactivate";

// The buttons that match the employee's current state. The server checks every change too.
export function EmployeeStatusActions({ userId, name, role, status }: EmployeeStatusActionsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (role === "admin") {
    return <p className="text-base text-muted-foreground">The owner account is always active.</p>;
  }

  const actions: { action: Action; label: string; variant: "default" | "outline" }[] =
    status === "pending"
      ? [
          { action: "approve", label: `Approve ${name}`, variant: "default" },
          { action: "reject", label: `Reject ${name}`, variant: "outline" },
        ]
      : status === "active"
        ? [{ action: "deactivate", label: `Deactivate ${name}`, variant: "outline" }]
        : [{ action: "reactivate", label: `Reactivate ${name}`, variant: "default" }];

  function run(action: Action) {
    setError(null);
    startTransition(async () => {
      const result = await changeEmployeeStatus({ userId, action });
      if (result.ok) {
        toast.success(result.data.message);
        router.refresh();
      } else {
        setError(result.message);
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a.action}
            type="button"
            variant={a.variant}
            disabled={pending}
            onClick={() => run(a.action)}
            className="min-h-11 px-4 text-base"
            aria-label={a.label}
          >
            {labelFor(a.action)}
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function labelFor(action: Action): string {
  switch (action) {
    case "approve":
      return "Approve employee";
    case "reject":
      return "Reject sign-up";
    case "deactivate":
      return "Deactivate";
    case "reactivate":
      return "Reactivate";
  }
}
