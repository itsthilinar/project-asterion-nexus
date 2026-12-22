"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/api/client.ts";
import { AMark, BandHeader, Brand, RoleBadge, type RoleTone } from "@/components/brand.tsx";
import { ThemeToggle } from "@/components/theme-toggle.tsx";
import { useSession } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useAction } from "@/hooks/use-api.ts";

export function SignIn({ ended }: { ended?: boolean }) {
  const { refresh } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = useAction(async () => {
    await api.auth.login(email, password);
    await refresh();
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void login.run();
  };

  const message = login.error instanceof Error ? login.error.message : login.error ? "Sign in failed. Try again." : null;
  const note = message ?? (ended ? "Your session ended. Sign in again." : null);

  return (
    <div className="site-glow flex min-h-dvh flex-col text-foreground">
    <BandHeader>
      <Brand />
      <div className="ml-auto">
        <ThemeToggle />
      </div>
    </BandHeader>
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-center justify-items-center gap-5 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:justify-items-stretch lg:gap-12 lg:px-8">
      <VestPanel />
      <Card className="flex w-full max-w-sm flex-col gap-6 rounded-2xl py-7 shadow-sm [--card-spacing:--spacing(6)] lg:max-w-none lg:py-8 lg:[--card-spacing:--spacing(8)]">
        <CardHeader className="gap-1.5">
          <h1 className="text-3xl leading-tight font-bold tracking-tight">Sign in</h1>
          <CardDescription className="text-base">Use the account you were given for your role.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-5" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={message ? true : undefined} aria-describedby={note ? "email-desc sign-in-note" : "email-desc"} required autoFocus />
              <p id="email-desc" className="text-sm text-muted-foreground">Your work email, like name@company.example.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={message ? true : undefined} aria-describedby={note ? "password-desc sign-in-note" : "password-desc"} required />
              <p id="password-desc" className="text-sm text-muted-foreground">Issued with your account. Capitals count.</p>
            </div>
            {note && (
              <p id="sign-in-note" role={message ? "alert" : "status"} className={message ? "text-sm text-refusal" : "text-sm text-muted-foreground"}>
                {note}
              </p>
            )}
            <Button type="submit" size="lg" className="mt-1 w-full" disabled={login.busy || !email || !password}>
              {login.busy ? "Signing in" : "Sign in"}
            </Button>
          </form>
        </CardContent>
        <p className="mx-(--card-spacing) mt-auto border-t border-hairline pt-5 text-sm text-muted-foreground">
          <Link href="/demo" className="font-semibold text-foreground underline decoration-vest-ink decoration-2 underline-offset-4 dark:decoration-vest">
            Open the demo
          </Link>{" "}
          to sign in as any role without a password.
        </p>
      </Card>
    </main>
    </div>
  );
}

const CREW: { tone: RoleTone; role: string }[] = [
  { tone: "white", role: "Project managers book specialists" },
  { tone: "blue", role: "Specialists record inspections" },
  { tone: "green", role: "Clients approve assignments" },
  { tone: "black", role: "Supervisors grant exceptions" },
];

function VestPanel() {
  return (
    <section aria-label="About Asterion Nexus" className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-2xl vest-lit p-5 shadow-sm lg:max-w-none lg:p-9">
      <AMark onVest className="size-11 lg:size-16" />
      <h2 className="mt-4 text-2xl leading-tight font-bold tracking-tight lg:mt-auto lg:pt-10 lg:text-4xl">Asterion Nexus</h2>
      <p className="mt-1 max-w-sm text-base lg:mt-2 lg:text-lg">Trusted procedures and specialist allocation, Release 1.</p>
      <ul className="mt-8 hidden gap-2.5 lg:grid">
        {CREW.map((c) => (
          <li key={c.tone} className="flex items-center gap-3 text-base font-medium">
            <RoleBadge tone={c.tone} decorative />
            {c.role}
          </li>
        ))}
      </ul>
    </section>
  );
}
