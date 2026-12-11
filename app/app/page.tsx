import { parseISO, format } from "date-fns";
import { ChecklistBoard } from "@/components/employee/checklist-board";
import { requireRole } from "@/server/queries/profile";
import { getTodayBoard } from "@/server/queries/board";

export default async function EmployeeHomePage() {
  const profile = await requireRole("employee");
  const board = await getTodayBoard(profile.id);
  const dateLabel = format(parseISO(board.storeDate), "EEEE, d MMMM");

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-8 sm:px-8">
      <header className="flex flex-col gap-1">
        <p className="text-base text-muted-foreground">{dateLabel}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{board.storeName}</h1>
      </header>
      <ChecklistBoard board={board} viewerId={profile.id} viewerName={profile.fullName} />
    </main>
  );
}
