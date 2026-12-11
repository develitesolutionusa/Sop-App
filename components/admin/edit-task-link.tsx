import Link from "next/link";

export function EditTaskLink({ taskId, title }: { taskId: string; title: string }) {
  return (
    <Link
      href={`/admin/tasks/${taskId}`}
      aria-label={`Edit ${title}`}
      className="inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-primary underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      Edit
    </Link>
  );
}
