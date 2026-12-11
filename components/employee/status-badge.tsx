import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { statusLabel, type TaskStatus } from "@/lib/time";
import { cn } from "@/lib/utils";

const STYLES: Record<TaskStatus, string> = {
  on_time: "bg-success/15 text-success",
  late: "bg-late/15 text-late",
  missed: "bg-missed/15 text-missed",
  pending: "bg-muted text-muted-foreground",
};

const ICONS: Record<TaskStatus, typeof Circle> = {
  on_time: CheckCircle2,
  late: Clock,
  missed: XCircle,
  pending: Circle,
};

// Status is always shown as text and an icon, never color alone.
export function StatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const Icon = ICONS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
        STYLES[status],
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      {statusLabel(status)}
    </span>
  );
}
