"use client";

import { useEffect, useRef } from "react";

export function useReveal<T extends HTMLElement>(key: unknown = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!key || !ref.current || matchMedia("(min-width: 1024px)").matches) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [key]);
  return ref;
}
