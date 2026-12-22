"use client";

import { usePersona } from "@/components/session.tsx";
import { Section } from "@/components/flow.tsx";
import { FlowList, Overview } from "@/flows/overview.tsx";

export function ProductHome() {
  const persona = usePersona();
  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">Welcome, {persona.name.split(" ")[0]}</h1>
        {persona.role && (
          <p className="mt-1 text-sm text-muted-foreground">
            {persona.role}, {persona.org}
          </p>
        )}
      </header>
      {persona.flows.length === 0 ? (
        <p className="max-w-prose text-sm text-muted-foreground">
          This release has no screen for your role. Your operations are available through the REST API.
        </p>
      ) : (
        <>
          <Overview actions={false}>
            <Section title="Your work">
              <FlowList />
            </Section>
          </Overview>
        </>
      )}
    </div>
  );
}
