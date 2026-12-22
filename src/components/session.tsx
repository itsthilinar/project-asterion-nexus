"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiFailure, UNAUTHENTICATED_EVENT } from "@/api/client.ts";
import { clearTrail } from "@/api/trail.ts";
import { forgetRecords } from "@/lib/records.ts";
import { PERSONAS, type Persona } from "@/lib/personas.ts";
import type { SessionView } from "@/shared";

type State = { status: "loading" } | { status: "signedOut"; ended?: boolean } | { status: "ready"; me: SessionView };

interface Session {
  state: State;
  refresh(): Promise<void>;
  signOut(): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider");
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setState((current) => (current.status === "ready" && JSON.stringify(current.me) === JSON.stringify(me) ? current : { status: "ready", me }));
    } catch (error) {
      if (error instanceof ApiFailure && error.status === 401) setState((current) => (current.status === "ready" ? { status: "signedOut", ended: true } : { status: "signedOut" }));
      else throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    clearTrail();
    forgetRecords();
    setState({ status: "signedOut" });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh().catch(() => setState({ status: "signedOut" }));
    const lost = () => setState((current) => (current.status === "ready" ? { status: "signedOut", ended: true } : { status: "signedOut" }));
    const recheck = () => {
      if (document.visibilityState === "visible") refresh().catch(() => undefined);
    };
    window.addEventListener(UNAUTHENTICATED_EVENT, lost);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener(UNAUTHENTICATED_EVENT, lost);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [refresh]);

  const value = useMemo(() => ({ state, refresh, signOut }), [state, refresh, signOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function usePersona(): Persona {
  const { state } = useSession();
  if (state.status !== "ready") throw new Error("usePersona needs a signed-in person");
  const known = PERSONAS.find((p) => p.nexusId === state.me.nexusId);
  return known ?? { nexusId: state.me.nexusId, name: state.me.name, role: "", org: "", flows: [], hint: "" };
}
