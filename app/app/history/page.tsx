import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { StatusBadge } from "@/components/employee/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { historyRangeSchema } from "@/lib/validators/checklists";
import { getStoreToday } from "@/server/queries/board";
import { getMyHistory } from "@/server/queries/history";
import { requireRole } from "@/server/queries/profile";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MyHistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const profile = await requireRole("employee");
  const today = await getStoreToday(profile.id);
  const params = await searchParams;

  const defaultTo = today;
  const defaultFrom = format(addDays(parseISO(today), -6), "yyyy-MM-dd");
  const raw = {
    from: pickString(params.from) ?? defaultFrom,
    to: pickString(params.to) ?? defaultTo,
  };
  const parsed = historyRangeSchema.safeParse(raw);

  const range = parsed.success ? parsed.data : { from: defaultFrom, to: defaultTo };
  const rows = parsed.success ? await getMyHistory(profile.id, range) : [];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-8 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">My history</h1>

      <form
        method="get"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-end"
      >
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="from" className="text-base">
            From
          </Label>
          <Input
            id="from"
            name="from"
            type="date"
            defaultValue={raw.from}
            className="min-h-11 text-base"
          />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="to" className="text-base">
            To
          </Label>
          <Input
            id="to"
            name="to"
            type="date"
            defaultValue={raw.to}
            className="min-h-11 text-base"
          />
        </div>
        <Button type="submit" className="min-h-11 px-5 text-base">
          Show check-offs
        </Button>
      </form>

      {!parsed.success ? (
        <p role="alert" className="text-base text-destructive">
          {parsed.error.issues[0]?.message ?? "Check the dates and try again."}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No check-offs in this range"
          description="Your completed tasks will show here. Try a wider date range."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[40rem] text-left text-base">
            <caption className="sr-only">
              Your check-offs from {range.from} to {range.to}
            </caption>
            <thead className="bg-muted text-sm text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Date
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Task
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Scheduled
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Done at
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border align-top">
                  <td className="px-4 py-3 whitespace-nowrap">{row.storeDate}</td>
                  <td className="px-4 py-3">
                    {row.taskTitle}
                    {row.note ? (
                      <p className="text-sm text-muted-foreground">Note: {row.note}</p>
                    ) : null}
                    {row.undone ? <p className="text-sm text-muted-foreground">Undone</p> : null}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{row.scheduledTime}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatInTimeZone(new Date(row.completedAt), row.timezone, "h:mm a")}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                    {row.minutesLate > 0 ? (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {row.minutesLate} min after time
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

function pickString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}
