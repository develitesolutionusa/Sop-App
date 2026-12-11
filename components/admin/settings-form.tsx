"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSettings } from "@/server/actions/admin-settings";

type SettingsFormProps = {
  initial: { storeName: string; timezone: string; graceMinutes: number; undoMinutes: number };
};

// Store-wide settings. The timezone decides what "today" means for every screen and report.
export function SettingsForm({ initial }: SettingsFormProps) {
  const router = useRouter();
  const ids = {
    name: useId(),
    timezone: useId(),
    grace: useId(),
    undo: useId(),
  };
  const [storeName, setStoreName] = useState(initial.storeName);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [grace, setGrace] = useState(String(initial.graceMinutes));
  const [undo, setUndo] = useState(String(initial.undoMinutes));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateSettings({
        storeName,
        timezone,
        graceMinutes: Number(grace),
        undoMinutes: Number(undo),
      });
      if (result.ok) {
        toast.success("Settings saved");
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.name} className="text-base">
          Store name
        </Label>
        <Input
          id={ids.name}
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
          className="min-h-11 text-base"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={ids.timezone} className="text-base">
          Timezone
        </Label>
        <Input
          id={ids.timezone}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          placeholder="America/Chicago"
          className="min-h-11 text-base"
          aria-describedby={`${ids.timezone}-help`}
        />
        <p id={`${ids.timezone}-help`} className="text-sm text-muted-foreground">
          Use a name such as America/Chicago. Scheduled times and report dates use this timezone.
        </p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.grace} className="text-base">
            On-time grace (minutes)
          </Label>
          <Input
            id={ids.grace}
            type="number"
            inputMode="numeric"
            min={0}
            max={120}
            value={grace}
            onChange={(e) => setGrace(e.target.value)}
            className="min-h-11 text-base"
          />
          <p className="text-sm text-muted-foreground">
            A check-off within this time after the scheduled time counts as on time.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={ids.undo} className="text-base">
            Staff undo window (minutes)
          </Label>
          <Input
            id={ids.undo}
            type="number"
            inputMode="numeric"
            min={0}
            max={30}
            value={undo}
            onChange={(e) => setUndo(e.target.value)}
            className="min-h-11 text-base"
          />
          <p className="text-sm text-muted-foreground">
            After this, only you can undo a check-off.
          </p>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-base text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending} className="min-h-11 px-6 text-base">
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
