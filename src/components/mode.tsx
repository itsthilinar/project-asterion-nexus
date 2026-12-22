"use client";

import { createContext, useContext, type ComponentType } from "react";
import type { Route } from "@/components/app-shell.tsx";

export interface Mode {
  demo: boolean;
  base: string;
  Trail: ComponentType<{ className?: string }> | null;
}

export const ModeContext = createContext<Mode>({ demo: false, base: "", Trail: null });

export const useMode = () => useContext(ModeContext);

export function useHref() {
  const { base } = useMode();
  return (route: Route) => (route === "home" ? base || "/" : `${base}/${route}`);
}
