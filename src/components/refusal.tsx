"use client";

import type { ReactNode } from "react";
import { ApiFailure } from "@/api/client.ts";
import { useMode } from "@/components/mode.tsx";
import { useReveal } from "@/hooks/use-reveal.ts";
import { plainMessage } from "@/lib/plain.ts";
import { cn } from "@/lib/utils.ts";
import { RULES, statusMeaning, type ExceptionMap } from "@/lib/rules.ts";

interface RefusalProps {
  failure: unknown;
  exceptions?: ExceptionMap;
  title?: string;
  children?: ReactNode;
  className?: string;
}

export function Refusal({ failure, exceptions = {}, title, children, className }: RefusalProps) {
  const f = failure instanceof ApiFailure ? failure : new ApiFailure(0, { error: String(failure) }, "", "");
  const key = f.rule ?? String(f.status);
  const uc = exceptions[key] ?? exceptions[String(f.status)];
  const criterion = f.rule ? RULES[f.rule] : undefined;
  const ref = useReveal<HTMLElement>(failure);
  const { demo } = useMode();

  return (
    <section ref={ref} role="alert" aria-live="assertive" className={cn(
        "scroll-mt-24 rounded-xl border border-refusal-line bg-refusal-wash px-4 py-4 outline-none animate-in duration-300 ease-snappy fade-in-0 slide-in-from-bottom-2 md:px-5 motion-reduce:slide-in-from-bottom-0",
        className,
      )} data-testid="refusal">
      {demo && (
        <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-sm bg-refusal px-2 py-0.5 font-mono text-sm font-semibold text-background">{f.rule ?? uc?.ref ?? (f.status || "ERR")}</span>
        <span className="font-mono text-sm font-semibold text-refusal tabular">
          {f.status || "no response"} {statusMeaning(f.status)}
        </span>
      </div>
      <p className="mt-1 font-mono text-sm break-all tabular">
        {f.method} {f.path.split("?")[0]}
      </p>
        </>
      )}
      <h3 className={cn("text-xl leading-snug font-bold", demo && "mt-3")}>{title ?? (demo ? (f.rule ? "Refused by a business rule" : "Not done") : "That could not be done")}</h3>
      <p className="mt-1 text-base">{demo ? f.message : plainMessage(f)}</p>
      <dl className="mt-3 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        {demo && criterion && (
          <>
            <dt className="font-mono text-muted-foreground tabular">{f.rule}, Table 9</dt>
            <dd>{criterion}</dd>
          </>
        )}
        {demo && uc && (
          <>
            <dt className="font-mono text-muted-foreground tabular">{uc.ref}</dt>
            <dd>{uc.text}</dd>
          </>
        )}
        {(demo || f.method !== "GET") && (
          <>
            <dt className="text-muted-foreground">Effect</dt>
            <dd>{f.method === "GET" ? "Nothing was returned." : demo ? "Nothing was stored." : "Nothing was saved."}</dd>
          </>
        )}
      </dl>
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </section>
  );
}
