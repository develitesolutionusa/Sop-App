import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = { title: "Account deactivated" };

export default function DeactivatedPage() {
  return (
    <AuthShell
      title="Account deactivated"
      description="Your access to this store has been turned off. Ask the owner if you think this is a mistake."
    >
      <SignOutButton />
    </AuthShell>
  );
}
