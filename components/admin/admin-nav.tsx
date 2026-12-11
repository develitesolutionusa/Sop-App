"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ListChecks,
  ScrollText,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean }[] =
  [
    { href: "/admin", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/admin" },
    {
      href: "/admin/employees",
      label: "Employees",
      icon: Users,
      match: (p) => p.startsWith("/admin/employees"),
    },
    {
      href: "/admin/checklists",
      label: "Checklists",
      icon: ListChecks,
      match: (p) => p.startsWith("/admin/checklists") || p.startsWith("/admin/tasks"),
    },
    {
      href: "/admin/settings",
      label: "Settings",
      icon: Settings,
      match: (p) => p.startsWith("/admin/settings"),
    },
    {
      href: "/admin/audit",
      label: "Audit log",
      icon: ScrollText,
      match: (p) => p.startsWith("/admin/audit"),
    },
  ];

// One navigation list. On phones it is a fixed bottom bar; from 768px it becomes a sidebar.
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Owner"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-t-0 md:border-r md:pb-0"
    >
      <ul className="flex justify-around gap-1 p-1 md:flex-col md:justify-start md:gap-1 md:p-4">
        {LINKS.map((link) => {
          const active = link.match(pathname);
          const Icon = link.icon;
          return (
            <li key={link.href} className="flex-1 md:flex-none">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-4 md:text-base",
                  active ? "bg-accent text-accent-foreground" : "text-foreground hover:bg-muted",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span>{link.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
