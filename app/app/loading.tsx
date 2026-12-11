export default function EmployeeLoading() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 py-8" aria-busy="true">
      <p role="status" className="text-base text-muted-foreground">
        Loading today&apos;s checklists…
      </p>
      <div className="h-24 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
    </main>
  );
}
