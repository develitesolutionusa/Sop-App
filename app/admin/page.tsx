import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { countPendingEmployees } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

// The live KPIs, charts and reports arrive in Phase 6. Until then this links to the tools.
export default async function AdminHomePage() {
  const owner = await requireRole("admin");
  const pending = await countPendingEmployees(owner.id);

  const tiles = [
    {
      href: "/admin/employees",
      title: "Employees",
      text: pending > 0 ? `${pending} waiting for approval` : "Approve, deactivate and edit staff.",
    },
    { href: "/admin/checklists", title: "Checklists", text: "Add, reorder and archive tasks." },
    { href: "/admin/settings", title: "Settings", text: "Store name, timezone and time limits." },
    { href: "/admin/audit", title: "Audit log", text: "Every change and undo, with who and when." },
  ];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-8 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Overview</h1>
      <p className="text-lg text-muted-foreground">
        Today&apos;s results and reports arrive in a later update. For now, manage the store from
        here.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {tiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardTitle className="text-xl">{tile.title}</CardTitle>
                <CardDescription className="text-base">{tile.text}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
