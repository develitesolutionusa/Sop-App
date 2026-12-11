import type { ReactNode } from "react";
import { RoleGate } from "@/components/shared/role-gate";

// Every page under /app is protected by the server-side employee check in RoleGate.
export default function EmployeeLayout({ children }: { children: ReactNode }) {
  return <RoleGate role="employee">{children}</RoleGate>;
}
