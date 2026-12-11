import { SettingsForm } from "@/components/admin/settings-form";
import { getStoreSettings } from "@/server/queries/admin";
import { requireRole } from "@/server/queries/profile";

export default async function SettingsPage() {
  const owner = await requireRole("admin");
  const settings = await getStoreSettings(owner.id);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Store settings</h1>
        <p className="text-base text-muted-foreground">
          Changes apply straight away, for every device.
        </p>
      </div>
      <SettingsForm initial={settings} />
    </main>
  );
}
