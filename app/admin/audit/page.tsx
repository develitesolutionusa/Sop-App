import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { auditActionLabel } from "@/lib/admin/labels";
import { auditFilterSchema, AUDIT_ENTITIES, type AuditFilter } from "@/lib/validators/admin";
import { getStoreSettings, listAuditLog } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";
import { formatInTimeZone } from "date-fns-tz";

type SearchParams = Promise<{ entity?: string; from?: string; to?: string }>;

const ENTITY_LABELS: Record<(typeof AUDIT_ENTITIES)[number], string> = {
  all: "Everything",
  profile: "Employees",
  checklist: "Checklists",
  task: "Tasks",
  settings: "Settings",
};

function parseFilter(params: { entity?: string; from?: string; to?: string }): AuditFilter {
  const parsed = auditFilterSchema.safeParse({
    entity: params.entity || undefined,
    from: params.from || undefined,
    to: params.to || undefined,
  });
  return parsed.success ? parsed.data : { entity: "all" };
}

export default async function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  const owner = await requireRole("admin");
  const filter = parseFilter(await searchParams);
  const [settings, rows] = await Promise.all([
    getStoreSettings(owner.id),
    listAuditLog(owner.id, filter),
  ]);
  const filtered = filter.entity !== "all" || filter.from !== undefined || filter.to !== undefined;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-base text-muted-foreground">
          Every change the owner makes, and every undo. Times are in the store timezone,{" "}
          {settings.timezone}.
        </p>
      </div>

      <form
        method="get"
        role="search"
        className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="audit-entity" className="text-base">
            Show
          </Label>
          <select
            id="audit-entity"
            name="entity"
            defaultValue={filter.entity}
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {AUDIT_ENTITIES.map((e) => (
              <option key={e} value={e}>
                {ENTITY_LABELS[e]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="audit-from" className="text-base">
            From
          </Label>
          <input
            id="audit-from"
            name="from"
            type="date"
            defaultValue={filter.from ?? ""}
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-base"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="audit-to" className="text-base">
            To
          </Label>
          <input
            id="audit-to"
            name="to"
            type="date"
            defaultValue={filter.to ?? ""}
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-base"
          />
        </div>
        <Button type="submit" className="min-h-11 px-6 text-base">
          Apply
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title={filtered ? "Nothing matches these filters" : "No changes yet"}
          description={
            filtered
              ? "Try a wider date range or choose Everything."
              : "Changes you make to staff, checklists and settings are listed here."
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-base">
            <caption className="sr-only">Audit entries, newest first, up to 300</caption>
            <thead>
              <tr className="border-b border-border text-sm text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-medium">
                  When
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Who
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  What
                </th>
                <th scope="col" className="py-2 font-medium">
                  Details
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/60 align-top">
                  <td className="py-3 pr-4 whitespace-nowrap">
                    {formatInTimeZone(
                      new Date(row.createdAt),
                      settings.timezone,
                      "d MMM yyyy, h:mm a",
                    )}
                  </td>
                  <td className="py-3 pr-4">{row.actorName ?? "System"}</td>
                  <td className="py-3 pr-4">{auditActionLabel(row.action)}</td>
                  <td className="py-3 text-sm text-muted-foreground break-all">
                    {summarize(row.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === 300 ? (
        <p className="text-sm text-muted-foreground">
          Showing the latest 300 entries. Narrow the dates to see older ones.
        </p>
      ) : null}
    </main>
  );
}

// A short, readable line from the stored details. The full JSON stays in the database.
function summarize(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const d = details as Record<string, unknown>;
  if ("from" in d && "to" in d) return `${String(d.from)} → ${String(d.to)}`;
  const after = d.after as Record<string, unknown> | undefined;
  if (after) {
    const keys = [
      "title",
      "name",
      "full_name",
      "store_name",
      "scheduled_time",
      "is_active",
      "archived_at",
    ];
    return keys
      .filter((k) => k in after && after[k] !== null)
      .map((k) => `${k.replace(/_/g, " ")}: ${String(after[k])}`)
      .join(" · ");
  }
  if ("store_date" in d) return `store date ${String(d.store_date)}`;
  return "";
}
