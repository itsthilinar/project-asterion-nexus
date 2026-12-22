"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useMode } from "@/components/mode.tsx";
import { cn } from "@/lib/utils.ts";

interface FlowProps {
  title: string;
  trace: string;
  intro?: ReactNode;
  form: ReactNode;
  result?: ReactNode;
}

export function Flow({ title, trace, intro, form, result }: FlowProps) {
  const { demo, Trail } = useMode();
  const trails = (className?: string) => (Trail ? <Trail className={className} /> : null);
  const head = (
    <header>
      <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">{title}</h1>
      {demo && <p className="mt-1 font-mono text-xs text-muted-foreground">{trace}</p>}
      {intro && <div className="mt-3 max-w-prose text-sm text-muted-foreground">{intro}</div>}
    </header>
  );

  const card = <div data-form className="min-w-0 rounded-xl border border-hairline bg-card p-4 shadow-xs md:p-5">{form}</div>;

  if (result === undefined) {
    return (
      <div className="grid max-w-3xl min-w-0 grid-cols-1 content-start gap-6">
        {head}
        {card}
        {trails()}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="grid min-w-0 grid-cols-1 content-start gap-6">
        {head}
        {card}
        {trails("hidden lg:block")}
      </div>
      <div className="grid max-w-3xl min-w-0 grid-cols-1 content-start gap-6" id="result">
        {result ?? <Pending>{demo ? "The server's answer shows here: a receipt when it is stored, or a refusal naming the rule that stopped it." : "The outcome shows here."}</Pending>}
        {trails("lg:hidden")}
      </div>
    </div>
  );
}

export function Field({ id, label, hint, children, className }: { id: string; label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <Label htmlFor={id}>
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Section({ title, children, aside, mono }: { title: string; children: ReactNode; aside?: ReactNode; mono?: boolean }) {
  return (
    <section data-panel>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-hairline pb-2.5">
        <SectionTitle>{title}</SectionTitle>
        {aside && <span className={cn("text-xs text-muted-foreground", mono && "font-mono tabular")}>{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-bold whitespace-nowrap">
      <span className="h-3.5 w-1 shrink-0 rounded-full bg-vest" aria-hidden="true" />
      {children}
    </h2>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-hairline">{children}</ul>;
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-2 pt-3" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 rounded-lg" />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-4 text-sm text-muted-foreground">{children}</p>;
}

export function Pending({ children }: { children: ReactNode }) {
  const { demo } = useMode();
  return (
    <Section title={demo ? "Response" : "Result"} aside={demo ? "nothing sent yet" : undefined}>
      <Empty>{children}</Empty>
    </Section>
  );
}
