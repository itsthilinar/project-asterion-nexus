"use client";

import { useTrail } from "@/api/trail.ts";
import { SectionTitle } from "@/components/flow.tsx";
import { cn } from "@/lib/utils.ts";

export function Trail({ className }: { className?: string }) {
  const entries = useTrail().slice(0, 8);
  return (
    <section className={cn("rounded-xl border border-hairline bg-card px-4 py-3.5 shadow-xs", className)} aria-label="Requests sent from this screen">
      <div className="border-b border-hairline pb-2.5">
        <SectionTitle>Requests from this screen</SectionTitle>
      </div>
      {entries.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Nothing sent yet. Each REST call appears here with its status and rule id.</p>
      ) : (
        <ol className="mt-1 font-mono text-xs leading-6 tabular">
          {entries.map((e) => {
            const bad = e.status === "network" || e.status >= 400;
            return (
              <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2.5 border-b border-hairline py-0.5 last:border-b-0">
                <span className="text-muted-foreground">{e.at}</span>
                <span className="truncate text-muted-foreground" title={`${e.method} ${e.path}`}>
                  {e.method} {e.path}
                </span>
                <span className={cn("text-right font-semibold", bad && "text-refusal")}>
                  {e.status}
                  {e.rule ? ` ${e.rule}` : ""}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
