import Link from "next/link";
import { CalendarClock, ClipboardCheck, Sunrise } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Store SOP";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4 md:px-10">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"
          >
            <ClipboardCheck className="size-6" />
          </span>
          <p className="text-lg font-semibold tracking-tight">{appName}</p>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-6 px-6 py-10 md:grid-cols-[1.4fr_1fr] md:px-10">
        <section className="flex flex-col gap-4">
          <Badge className="w-fit bg-accent text-accent-foreground">Phase 1 · Foundation</Badge>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Every opening and closing task, done and accounted for.
          </h1>
          <p className="max-w-prose text-lg text-muted-foreground">
            Checklists for opening and closing the store, with a clear record of who finished each
            task and when. Sign in to get started.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              nativeButton={false}
              render={<Link href="/sign-in" />}
              size="lg"
              className="min-h-11 px-6 text-base"
            >
              Sign in
            </Button>
          </div>
        </section>

        <Card className="self-start">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Sunrise aria-hidden="true" className="size-5 text-saffron" />
              Opening checklist
            </CardTitle>
            <CardDescription>Sample progress preview</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-base">
              <span className="font-medium">7 of 13 done</span>
              <span className="flex items-center gap-1 text-success">
                <CalendarClock aria-hidden="true" className="size-4" />
                On track
              </span>
            </div>
            <Progress value={54} aria-label="Opening checklist progress" />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
