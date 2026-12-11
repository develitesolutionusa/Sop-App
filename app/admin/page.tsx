import { SignOutButton } from "@/components/auth/sign-out-button";

export default function AdminHomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Admin dashboard</h1>
      <p className="text-lg text-muted-foreground">
        Overview, reports and settings arrive in later phases.
      </p>
      <div>
        <SignOutButton />
      </div>
    </main>
  );
}
