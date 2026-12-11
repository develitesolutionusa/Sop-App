"use client";

import { Button } from "@/components/ui/button";

// Shown when today's board cannot load. The reset retries the request.
export default function EmployeeError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Checklists did not load</h1>
      <p className="text-lg text-muted-foreground" role="alert">
        Check your internet connection, then try again. If it keeps happening, tell the owner.
      </p>
      <Button className="min-h-11 px-5 text-base" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
