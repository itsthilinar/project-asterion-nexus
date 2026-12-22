import { useSyncExternalStore } from "react";

export interface TrailEntry {
  id: number;
  at: string;
  method: string;
  path: string;
  status: number | "network";
  rule?: string;
}

let entries: TrailEntry[] = [];
let seq = 0;
const listeners = new Set<() => void>();

export function record(entry: Omit<TrailEntry, "id" | "at">) {
  entries = [{ ...entry, id: ++seq, at: new Date().toISOString().slice(11, 19) + "Z" }, ...entries].slice(0, 40);
  listeners.forEach((l) => l());
}

export function clearTrail() {
  entries = [];
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useTrail = () => useSyncExternalStore(subscribe, () => entries);
