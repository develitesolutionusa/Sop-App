import type { ReactNode } from "react";
import { RoleGate } from "@/components/shared/role-gate";
import { EmployeeNav } from "@/components/employee/employee-nav";

// Every page under /app is protected by the server-side employee check in RoleGate.
// The check reads the session per request, so this layout opts out of instant validation.
export const instant = false;

export default function EmployeeLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate role="employee">
      <EmployeeNav />
      {children}
    </RoleGate>
  );
}
