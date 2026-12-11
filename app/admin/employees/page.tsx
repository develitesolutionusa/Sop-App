import Link from "next/link";
import { EmployeeStatusActions } from "@/components/admin/employee-status-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { statusLabel } from "@/lib/admin/labels";
import { employeeFilterSchema, type EmployeeFilter } from "@/lib/validators/admin";
import { listEmployees } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

type SearchParams = Promise<{ q?: string; status?: string }>;

// Falls back to "everyone" when the filter in the address bar is not valid.
function parseFilter(params: { q?: string; status?: string }): EmployeeFilter {
  const parsed = employeeFilterSchema.safeParse({
    q: params.q ?? "",
    status: params.status ?? "all",
  });
  return parsed.success ? parsed.data : { q: "", status: "all" };
}

export default async function EmployeesPage({ searchParams }: { searchParams: SearchParams }) {
  const owner = await requireRole("admin");
  const filter = parseFilter(await searchParams);
  const rows = await listEmployees(owner.id, filter);
  const filtered = filter.q !== "" || filter.status !== "all";

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-8 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Employees</h1>

      <form
        method="get"
        role="search"
        className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="employee-search" className="text-base">
            Search by name or email
          </Label>
          <Input
            id="employee-search"
            name="q"
            defaultValue={filter.q}
            className="min-h-11 text-base"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="employee-status" className="text-base">
            Status
          </Label>
          <select
            id="employee-status"
            name="status"
            defaultValue={filter.status}
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">Everyone</option>
            <option value="pending">Waiting for approval</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </div>
        <Button type="submit" className="min-h-11 px-6 text-base">
          Search
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title={filtered ? "No one matches these filters" : "No employees yet"}
          description={
            filtered
              ? "Try a different name or choose Everyone."
              : "New sign-ups appear here for approval. Share the sign-up page with your staff."
          }
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Employees">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <Link
                  href={`/admin/employees/${row.id}`}
                  className="text-xl font-semibold text-primary underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded"
                >
                  {row.fullName}
                </Link>
                <p className="truncate text-base text-muted-foreground">{row.email}</p>
                <p className="text-sm font-medium">
                  {row.role === "admin" ? "Owner" : statusLabel(row.status)}
                </p>
              </div>
              <EmployeeStatusActions
                userId={row.id}
                name={row.fullName}
                role={row.role}
                status={row.status}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
