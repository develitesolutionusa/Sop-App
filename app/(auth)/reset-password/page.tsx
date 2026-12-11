import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { AuthShell } from "@/components/auth/auth-shell";

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

// The token comes from the URL, which is request-time data. It is read inside Suspense
// so the page shell can still be prerendered (Cache Components requirement).
export default function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  return (
    <AuthShell title="Choose a new password">
      <Suspense fallback={<ResetPasswordForm token={null} />}>
        <ResetPasswordFormWithToken searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function ResetPasswordFormWithToken({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const value = Array.isArray(token) ? token[0] : token;
  return <ResetPasswordForm token={value ?? null} />;
}
