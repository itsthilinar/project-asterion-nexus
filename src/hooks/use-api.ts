"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { withSignal } from "@/api/client.ts";

export function useAction<A extends unknown[], T>(fn: (...args: A) => Promise<T>) {
  const [state, setState] = useState<{ busy: boolean; data?: T; error?: unknown }>({ busy: false });
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const run = useCallback(async (...args: A) => {
    setState({ busy: true });
    try {
      const data = await fnRef.current(...args);
      setState({ busy: false, data });
      return data;
    } catch (error) {
      setState({ busy: false, error });
      return undefined;
    }
  }, []);
  const reset = useCallback(() => setState({ busy: false }), []);
  return { ...state, run, reset };
}

export function useLoad<T>(fn: () => Promise<T>, deps: readonly unknown[]) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error?: unknown }>();
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const key = JSON.stringify([...deps, tick]);
  useEffect(() => {
    const controller = new AbortController();
    withSignal(controller.signal, () => fnRef.current()).then(
      (data) => !controller.signal.aborted && setResult({ key, data }),
      (error) => !controller.signal.aborted && setResult({ key, error }),
    );
    return () => controller.abort();
  }, [key]);
  const current = result?.key === key ? result : undefined;
  return { loading: !current, data: (current ?? result)?.data, error: current?.error, reload: () => setTick((t) => t + 1) };
}
