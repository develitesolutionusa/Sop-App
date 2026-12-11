import { PasswordForm } from "@/components/employee/password-form";
import { ProfileForm } from "@/components/employee/profile-form";
import { requireRole } from "@/server/queries/profile";

export default async function ProfilePage() {
  const profile = await requireRole("employee");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-5 py-8 sm:px-8">
      <section aria-labelledby="profile-heading" className="flex flex-col gap-5">
        <h1 id="profile-heading" className="text-3xl font-semibold tracking-tight">
          Profile
        </h1>
        <ProfileForm
          initialName={profile.fullName}
          initialPhone={profile.phone}
          email={profile.email}
        />
      </section>
      <section
        aria-labelledby="password-heading"
        className="flex flex-col gap-5 border-t border-border pt-8"
      >
        <h2 id="password-heading" className="text-2xl font-semibold tracking-tight">
          Change password
        </h2>
        <PasswordForm />
      </section>
    </main>
  );
}
