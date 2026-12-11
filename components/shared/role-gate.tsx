import type { ReactNode } from "react";
import { Suspense } from "react";
import { requireRole } from "@/server/queries/profile";

type RoleGateProps = {
  role: "admin" | "employee";
  children: ReactNode;
};

// Wraps a protected area. The session check runs inside Suspense, so the route can still
// prerender its loading shell. Children render only after requireRole passes; anyone else
// is redirected before any protected content is produced.
export function RoleGate({ role, children }: RoleGateProps) {
  return (
    <Suspense
      fallback={
        <div role="status" aria-live="polite" className="p-6 text-sm text-muted-foreground">
          Checking your access…
        </div>
      }
    >
      <RoleGateCheck role={role}>{children}</RoleGateCheck>
    </Suspense>
  );
}

async function RoleGateCheck({ role, children }: RoleGateProps) {
  await requireRole(role);
  return children;
}
