"use client";

import Link from "next/link";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { api } from "@/api/client.ts";
import { FLOWS } from "@/components/app-shell.tsx";
import { Trail } from "@/components/demo/trail.tsx";
import { PersonaList } from "@/components/demo/persona-switcher.tsx";
import { Section } from "@/components/flow.tsx";
import { useHref } from "@/components/mode.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { usePersona } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Label } from "@/components/ui/label.tsx";
import { FlowList, Overview } from "@/flows/overview.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import { fmtStamp } from "@/lib/time.ts";

const STORY = [
  [
    "Dilini",
    "books Nuwan tomorrow morning and is refused (BR7), then books him in the afternoon",
    "book",
  ],
  ["Fathima", "approves the new assignment for Nuwarawewa (UC10)", "approvals"],
  [
    "Tharushi",
    "submits a record before approval (BR5), then again once Fathima approves Tharushi's own assignment",
    "record",
  ],
  [
    "Arjun",
    "reviews version 4 from the old emailed copy (BR3), then from the screen",
    "review",
  ],
  ["Nirmala", "publishes version 4, which supersedes version 2 (BR4)", "publish"],
  ["Ishara", "grants an exception after a call from site (UC12)", "exception"],
  [
    "Dilini",
    "opens the evidence for the disputed record R-1 (UC14)",
    "evidence",
  ],
] as const;

function DemoControls() {
  const status = useLoad(() => api.demo.status(), []);
  const reset = useAction(() => api.demo.reset());
  const toggle = useAction((available: boolean) =>
    api.demo.setDirectory(available),
  );
  const [confirming, setConfirming] = useState(false);

  if (status.loading) return null;
  if (status.error)
    return (
      <p className="py-3 text-sm text-muted-foreground">
        Demo controls are off on this server (DEMO_RESET_ENABLED is not set).
      </p>
    );

  const directoryAvailable =
    toggle.data?.directoryAvailable ??
    reset.data?.directoryAvailable ??
    status.data?.directoryAvailable ??
    true;
  return (
    <div className="grid gap-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <Button
              variant="default"
              disabled={reset.busy}
              onClick={async () => {
                await reset.run();
                setConfirming(false);
              }}
            >
              <RotateCcw aria-hidden="true" />
              {reset.busy ? "Resetting" : "Yes, reset everything"}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep the data
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            <RotateCcw aria-hidden="true" />
            Reset demo data
          </Button>
        )}
        {reset.data && !confirming && (
          <span className="text-sm text-muted-foreground">
            Reseeded at {fmtStamp(reset.data.resetAt.slice(0, 19) + "Z")}
          </span>
        )}
      </div>
      {confirming && (
        <p className="text-sm text-muted-foreground">
          This replays the seed story with dates from now and removes every
          booking, review and record made since.
        </p>
      )}
      {reset.error ? <Refusal failure={reset.error} /> : null}
      <div className="flex items-start gap-3">
        <Checkbox
          id="directory"
          className="mt-0.5 size-5"
          checked={!directoryAvailable}
          disabled={toggle.busy}
          onCheckedChange={(v) => toggle.run(v !== true)}
        />
        <Label htmlFor="directory" className="grid gap-0.5 text-sm font-normal">
          <span className="font-medium">Corporate Directory unavailable</span>
          <span className="text-muted-foreground">
            Suitability checks and evidence then fail closed with 503 (CW1 A14).
          </span>
        </Label>
      </div>
    </div>
  );
}

export function DemoHome() {
  const persona = usePersona();
  const href = useHref();
  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">Acting as {persona.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {persona.role}, {persona.org}. <span className="font-mono">{persona.nexusId}</span>
        </p>
      </header>

      <Overview />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:gap-8">
        <div className="grid min-w-0 content-start gap-6">
          <Section title="Your flows">
            <FlowList />
          </Section>

          <Section title="The story, end to end">
            <ol className="divide-y divide-hairline text-sm">
              {STORY.map(([who, what, flow], i) => (
                <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-2 py-2.5">
                  <span className="font-mono text-muted-foreground tabular">{i + 1}</span>
                  <span>
                    <span className="font-medium">{who}</span> {what}.{" "}
                    <Link href={href(flow)} className="underline underline-offset-4">
                      {FLOWS[flow].short}
                    </Link>
                  </span>
                </li>
              ))}
            </ol>
          </Section>

          <Section title="Demo data">
            <DemoControls />
          </Section>
          <Trail />
        </div>

        <Section title="Switch persona" aside="Opens the client app, no password">
          <PersonaList />
        </Section>
      </div>
    </div>
  );
}
