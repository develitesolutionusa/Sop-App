import type { ReactNode } from "react";

// Shown when a list has nothing in it. Says what happened and what to do next.
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-dashed border-border bg-card/60 p-6">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-base text-muted-foreground">{description}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
