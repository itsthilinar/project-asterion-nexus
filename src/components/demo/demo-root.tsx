"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { LogOut } from "lucide-react";
import { AppShell, useRoute } from "@/components/app-shell.tsx";
import { BandHeader, HeaderDivider } from "@/components/brand.tsx";
import { PersonaList, PersonaSheet } from "@/components/demo/persona-switcher.tsx";
import { Trail } from "@/components/demo/trail.tsx";
import { ModeContext, type Mode } from "@/components/mode.tsx";
import { SessionProvider, usePersona, useSession } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";

// Same flow screens as the product, plus persona picking, rule ids and the request trail.
const DEMO: Mode = { demo: true, base: "/demo", Trail };

function DemoAccount() {
  const { signOut } = useSession();
  return (
    <div className="flex items-center gap-1">
      <PersonaSheet />
      <HeaderDivider />
      <Button variant="ghost" className="size-11 gap-1.5 rounded-lg p-0 text-muted-foreground hover:text-foreground sm:size-auto sm:h-9 sm:px-2.5" onClick={() => void signOut()} aria-label="Sign out">
        <LogOut aria-hidden="true" />
        <span className="hidden sm:inline">Sign out</span>
      </Button>
    </div>
  );
}

function Ready({ children }: { children: ReactNode }) {
  const route = useRoute();
  const persona = usePersona();
  return (
    <AppShell route={route} account={<DemoAccount />} showOthers>
      <Fragment key={`${route}-${persona.nexusId}`}>{children}</Fragment>
    </AppShell>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { state } = useSession();
  if (state.status === "loading") return <div className="min-h-dvh bg-background" aria-busy="true" />;
  if (state.status === "signedOut")
    return (
      <div className="site-glow min-h-dvh">
      <BandHeader demo />
      <main className="mx-auto grid max-w-xl gap-4 px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Pick a person</h1>
        <p className="text-sm text-muted-foreground">Picking a person signs you in as them without a password and opens the client app. <Link href="/" className="underline underline-offset-4">Open the client app</Link> to sign in with a password instead.</p>
        <div className="overflow-hidden rounded-xl border border-hairline bg-card shadow-xs">
          <PersonaList />
        </div>
      </main>
      </div>
    );
  return <Ready>{children}</Ready>;
}

export function DemoRoot({ children }: { children: ReactNode }) {
  return (
    <ModeContext value={DEMO}>
      <SessionProvider>
        <Gate>{children}</Gate>
      </SessionProvider>
    </ModeContext>
  );
}
