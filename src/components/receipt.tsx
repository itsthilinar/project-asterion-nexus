"use client";

import type { ReactNode } from "react";
import { useMode } from "@/components/mode.tsx";
import { useReveal } from "@/hooks/use-reveal.ts";
import { cn } from "@/lib/utils.ts";

export interface ReceiptRow {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

interface ReceiptProps {
  status: string;
  plainStatus?: string;
  title: string;
  rows: ReceiptRow[];
  tone?: "ok" | "flag";
  children?: ReactNode;
}

export function Receipt({ status, plainStatus, title, rows, tone = "ok", children }: ReceiptProps) {
  const { demo } = useMode();
  const ref = useReveal<HTMLElement>(status + title);
  return (
    <section
      ref={ref}
      aria-live="polite"
      className={cn(
        "scroll-mt-24 rounded-xl border px-4 py-4 animate-in duration-300 ease-snappy fade-in-0 slide-in-from-bottom-2 md:px-5 motion-reduce:slide-in-from-bottom-0",
        tone === "ok" ? "border-ok-line bg-ok-wash" : "border-refusal-line bg-refusal-wash",
      )}
      data-testid="receipt"
    >
      {demo ? (
        <span className={cn("font-mono text-sm font-semibold tabular", tone === "flag" ? "text-refusal" : "text-ok")}>{status}</span>
      ) : (
        <span className={cn("text-sm font-semibold", tone === "flag" ? "text-refusal" : "text-ok")}>{plainStatus ?? status.replace(/^\d+ [A-Za-z]+, ?/, "")}</span>
      )}
      <h3 className="mt-1.5 text-xl leading-snug font-bold">{title}</h3>
      <dl className="mt-3 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className={cn("min-w-0 break-words", r.mono && "font-mono tabular")}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </section>
  );
}
