import type { ReactNode } from "react";
import { requireRole } from "@/server/queries/profile";

// Every page under /admin checks the session and role on the server.
// The session is read from request headers, so this segment is dynamic by design.
// `instant = false` lets it block on the server instead of failing prerender validation.
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole("admin");
  return <>{children}</>;
}
