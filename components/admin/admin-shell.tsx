import type { ReactNode } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";

type AdminShellProps = {
  children: ReactNode;
  storeName: string;
  timezone: string;
  ownerName: string;
};

// Frame for every owner screen: top bar with the store, the store-local date and the owner,
// then the navigation (sidebar on tablets, bottom bar on phones) and the page.
export function AdminShell({ children, storeName, timezone, ownerName }: AdminShellProps) {
  const today = formatInTimeZone(new Date(), timezone, "EEEE d MMMM yyyy");
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <AdminNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-5 py-3 sm:px-8">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-primary">{storeName}</p>
            <p className="text-sm text-muted-foreground">{today}</p>
          </div>
          <div className="flex items-center gap-3">
            <p className="hidden text-sm text-muted-foreground sm:block">{ownerName}</p>
            <SignOutButton />
          </div>
        </header>
        <div className="flex-1 pb-28 md:pb-10">{children}</div>
      </div>
    </div>
  );
}
