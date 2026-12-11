import Link from "next/link";
import { notFound } from "next/navigation";
import { EmployeeEditForm } from "@/components/admin/employee-edit-form";
import { EmployeeStatusActions } from "@/components/admin/employee-status-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/employee/status-badge";
import { formatInTimeZone } from "date-fns-tz";
import { z } from "zod";
import { formatTime12, statusLabel } from "@/lib/admin/labels";
import { computeTaskStatus } from "@/lib/time";
import { getEmployee, getStoreSettings, listEmployeeCompletions } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

type Params = Promise<{ id: string }>;

export default async function EmployeeDetailPage({ params }: { params: Params }) {
  const owner = await requireRole("admin");
  const { id } = await params;
  // Profile ids come from Better Auth and are text, not uuids. Only reject empty or huge input.
  if (!z.string().min(1).max(100).safeParse(id).success) notFound();

  const [employee, settings, completions] = await Promise.all([
    getEmployee(owner.id, id),
    getStoreSettings(owner.id),
    listEmployeeCompletions(owner.id, id),
  ]);
  if (!employee) notFound();

  const now = new Date();
  const history = completions.map((c) => {
    const completedAt = new Date(c.completedAt);
    const result = computeTaskStatus({
      storeDate: c.storeDate,
      scheduledTime: c.scheduledTime,
      storeTimezone: settings.timezone,
      graceMinutes: settings.graceMinutes,
      now,
      todayStoreDate: c.storeDate,
      completedAt,
    });
    return {
      ...c,
      status: result.status,
      completedLabel: formatInTimeZone(completedAt, settings.timezone, "h:mm a"),
    };
  });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <Link
          href="/admin/employees"
          className="text-base font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to employees
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">{employee.fullName}</h1>
        <p className="text-base text-muted-foreground">
          {employee.role === "admin" ? "Owner" : statusLabel(employee.status)}
        </p>
        <div className="pt-2">
          <EmployeeStatusActions
            userId={employee.id}
            name={employee.fullName}
            role={employee.role}
            status={employee.status}
          />
        </div>
      </div>

      <section aria-labelledby="details-heading" className="flex flex-col gap-5">
        <h2 id="details-heading" className="text-2xl font-semibold tracking-tight">
          Details
        </h2>
        <EmployeeEditForm
          userId={employee.id}
          initialName={employee.fullName}
          initialPhone={employee.phone}
          email={employee.email}
        />
      </section>

      <section
        aria-labelledby="history-heading"
        className="flex flex-col gap-5 border-t border-border pt-8"
      >
        <h2 id="history-heading" className="text-2xl font-semibold tracking-tight">
          Check-off history
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title="No check-offs yet"
            description="Once this employee marks tasks done, each one appears here with its time and status."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-base">
              <caption className="sr-only">Check-offs by this employee, newest first</caption>
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Date
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Task
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Scheduled
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Done at
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-border/60">
                    <td className="py-3 pr-4">{h.storeDate}</td>
                    <td className="py-3 pr-4">
                      {h.taskTitle}
                      {h.undone ? (
                        <span className="ml-2 text-sm text-muted-foreground">(undone)</span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4">{formatTime12(h.scheduledTime)}</td>
                    <td className="py-3 pr-4">{h.completedLabel}</td>
                    <td className="py-3">
                      <StatusBadge status={h.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
