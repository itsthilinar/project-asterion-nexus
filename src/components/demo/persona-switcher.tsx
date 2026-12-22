"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/api/client.ts";
import { clearTrail } from "@/api/trail.ts";
import { useSession } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet.tsx";
import { PersonChip, RoleAvatar } from "@/components/brand.tsx";
import { PERSONAS } from "@/lib/personas.ts";
import { cn } from "@/lib/utils.ts";

export function PersonaSheet() {
  const { state } = useSession();
  const [open, setOpen] = useState(false);
  const name = state.status === "ready" ? state.me.name : "Nobody";
  const role = PERSONAS.find((p) => state.status === "ready" && p.nexusId === state.me.nexusId)?.role ?? "";
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" className="h-11 gap-2.5 rounded-xl px-1.5 aria-expanded:bg-muted md:pr-3" aria-label={`Acting as ${name}, switch persona`}>
          <PersonChip name={name} role={role} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b border-hairline bg-background">
          <SheetTitle>Act as</SheetTitle>
          <SheetDescription>
            Demo only. Picking a person takes a signed session for them without a password and opens the client app, so every call still carries a real session cookie.
          </SheetDescription>
        </SheetHeader>
        <PersonaList onPick={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

export function PersonaList({ onPick }: { onPick?: () => void }) {
  const { state } = useSession();
  const router = useRouter();
  const current = state.status === "ready" ? state.me.nexusId : null;
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <>
      {failure && (
        <p role="alert" className="px-4 py-2 text-sm text-refusal">
          {failure}
        </p>
      )}
      <ul className="divide-y divide-hairline" aria-label="Personas">
        {PERSONAS.map((p) => {
          const active = p.nexusId === current;
          return (
            <li key={p.nexusId}>
              <button
                type="button"
                aria-pressed={active}
                onClick={async () => {
                  try {
                    if (!active) {
                      await api.demo.session(p.nexusId);
                      clearTrail();
                    }
                    setFailure(null);
                    onPick?.();
                    router.push("/");
                  } catch (error) {
                    setFailure(error instanceof Error ? error.message : "Could not switch persona");
                  }
                }}
                className={cn("grid w-full grid-cols-[2.25rem_1fr] gap-x-3 px-4 py-3 text-left transition-colors hover:bg-muted", active && "bg-muted shadow-[inset_3px_0_0_var(--vest)]")}
              >
                <RoleAvatar role={p.role} decorative className="row-span-2" />
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {p.role}, {p.org}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">{p.hint}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
