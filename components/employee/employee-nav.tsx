"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { SignOutButton } from "@/components/auth/sign-out-button";

const LINKS = [
  { href: "/app", label: "Today" },
  { href: "/app/history", label: "My history" },
  { href: "/app/profile", label: "Profile" },
];

// Top navigation for the employee area. Each link is a large, labelled touch target.
export function EmployeeNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Employee" className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-5 py-2 sm:px-8">
        <ul className="flex flex-wrap gap-1">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-lg px-4 text-base font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    active ? "bg-accent text-accent-foreground" : "text-foreground hover:bg-muted",
                  )}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <SignOutButton />
      </div>
    </nav>
  );
}
