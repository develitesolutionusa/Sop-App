import { SignUpForm } from "@/components/auth/sign-up-form";
import { AuthShell } from "@/components/auth/auth-shell";

export default function SignUpPage() {
  return (
    <AuthShell
      title="Create your account"
      description="The owner approves each account before you can open the checklists."
    >
      <SignUpForm />
    </AuthShell>
  );
}
