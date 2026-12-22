"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Fragment, useEffect, type ReactNode } from "react";
import { AppShell, useRoute } from "@/components/app-shell.tsx";
import { ModeContext, type Mode } from "@/components/mode.tsx";
import { AccountMenu } from "@/components/product/account-menu.tsx";
import { SignIn } from "@/components/product/sign-in.tsx";
import { SessionProvider, usePersona, useSession } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";

const PRODUCT: Mode = { demo: false, base: "", Trail: null };

function NotForYourRole() {
  return (
    <div className="grid max-w-prose gap-3">
      <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">This page is not part of your role</h1>
      <p className="text-sm text-muted-foreground">Your account does not use this screen. Your own work is on the home page.</p>
      <div>
        <Button asChild>
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}

function Ready({ children }: { children: ReactNode }) {
  const route = useRoute();
  const persona = usePersona();
  // Each person only gets the flows for their role; anything else shows a polite dead end.
  const allowed = route === "home" || persona.flows.includes(route);
  return (
    <AppShell route={route} account={<AccountMenu />} showOthers={false}>
      <Fragment key={`${route}-${persona.nexusId}`}>{allowed ? children : <NotForYourRole />}</Fragment>
    </AppShell>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const away = state.status === "signedOut" && pathname !== "/";
  useEffect(() => {
    if (away) router.replace("/");
  }, [away, router]);

  if (state.status === "loading" || away) return <div className="min-h-dvh bg-background" aria-busy="true" />;
  if (state.status === "signedOut") return <SignIn ended={state.ended} />;
  return <Ready>{children}</Ready>;
}

export function ProductRoot({ children }: { children: ReactNode }) {
  return (
    <ModeContext value={PRODUCT}>
      <SessionProvider>
        <Gate>{children}</Gate>
      </SessionProvider>
    </ModeContext>
  );
}
