import type { ReactNode } from "react";
import { RoleGate } from "@/components/shared/role-gate";

// Every page under /admin is protected by the server-side admin check in RoleGate.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <RoleGate role="admin">{children}</RoleGate>;
}
