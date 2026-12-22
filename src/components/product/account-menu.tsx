"use client";

import { LogOut } from "lucide-react";
import { useSession } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { HeaderDivider, PersonChip } from "@/components/brand.tsx";
import { PERSONAS } from "@/lib/personas.ts";

export function AccountMenu() {
  const { state, signOut } = useSession();
  const name = state.status === "ready" ? state.me.name : "";
  const role = PERSONAS.find((p) => state.status === "ready" && p.nexusId === state.me.nexusId)?.role ?? "";
  return (
    <div className="flex items-center gap-1">
      <span className="flex items-center gap-2.5 pr-1 pl-1.5">
        <PersonChip name={name} role={role} />
        <span className="sr-only md:hidden">Signed in as {name}</span>
      </span>
      <HeaderDivider />
      <Button variant="ghost" className="size-11 gap-1.5 rounded-lg p-0 text-muted-foreground hover:text-foreground sm:size-auto sm:h-9 sm:px-2.5" onClick={() => void signOut()} aria-label="Sign out">
        <LogOut aria-hidden="true" />
        <span className="hidden sm:inline">Sign out</span>
      </Button>
    </div>
  );
}
