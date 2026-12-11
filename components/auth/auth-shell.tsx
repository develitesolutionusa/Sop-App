import type { ReactNode } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";

type AuthShellProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

// Shared layout for sign-in, sign-up and the other account screens.
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-6 py-4 md:px-10">
        <Link href="/" className="flex items-center gap-3 rounded-lg focus-visible:outline-2">
          <span
            aria-hidden="true"
            className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
          >
            <ClipboardCheck className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            {process.env.NEXT_PUBLIC_APP_NAME ?? "Store SOP"}
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm md:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
