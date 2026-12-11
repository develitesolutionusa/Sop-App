import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { RoleGate } from "@/components/shared/role-gate";
import { getStoreSettings } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

// Every page under /admin is protected by the server-side owner check in RoleGate.
// The check reads the session per request, so this layout opts out of instant validation.
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="admin">
      <AdminFrame>{children}</AdminFrame>
    </RoleGate>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const owner = await requireRole("admin");
  const settings = await getStoreSettings(owner.id);
  return (
    <AdminShell
      storeName={settings.storeName}
      timezone={settings.timezone}
      ownerName={owner.fullName}
    >
      {children}
    </AdminShell>
  );
}
