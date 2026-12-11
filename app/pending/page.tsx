import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = { title: "Waiting for approval" };

export default function PendingPage() {
  return (
    <AuthShell
      title="Waiting for approval"
      description="Thanks for signing up. The owner needs to approve your account before you can use the checklists. You will get access as soon as it is approved."
    >
      <SignOutButton />
    </AuthShell>
  );
}
