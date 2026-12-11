import { SignOutButton } from "@/components/auth/sign-out-button";

export default function EmployeeHomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Today&apos;s checklists</h1>
      <p className="text-lg text-muted-foreground">Checklists and check-offs arrive in Phase 4.</p>
      <div>
        <SignOutButton />
      </div>
    </main>
  );
}
