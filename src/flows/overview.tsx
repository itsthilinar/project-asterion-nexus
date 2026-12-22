"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "@/api/client.ts";
import { FLOWS } from "@/components/app-shell.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { useHref, useMode } from "@/components/mode.tsx";
import { usePersona } from "@/components/session.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useLoad } from "@/hooks/use-api.ts";
import type { FlowId } from "@/lib/personas.ts";
import { statusLabel } from "@/lib/plain.ts";
import { projectName, siteName } from "@/lib/sites.ts";
import { fmtSlot } from "@/lib/time.ts";

export const BLURB: Record<FlowId, string> = {
  book: "Find specialists who pass every check for a slot, then book one.",
  approvals: "Approve or reject specialists booked onto your organisation's projects.",
  review: "Read the changed sections of a version and record a review against its fingerprint.",
  publish: "Put an approved version in force. The one it replaces is superseded.",
  record: "Sign and submit an inspection record from site, safe to resend.",
  evidence: "Show the version, reviews, exception and approvals behind a record.",
  exception: "Let a specialist depart from one section for a set time window.",
};

interface Pending {
  key: string;
  title: string;
  detail: string;
  flow?: FlowId;
}

interface Overview {
  heading: string;
  items: Pending[];
  empty: string;
  facts: [string, string][];
}

const spaced = (role: string) => role.replace(/([a-z])([A-Z])/g, "$1 $2");

function useOverview() {
  const persona = usePersona();
  const { demo } = useMode();
  const has = (f: FlowId) => persona.flows.includes(f);
  return useLoad(async (): Promise<Overview> => {
    const [me, inForce, approvals, queue] = await Promise.all([
      api.me(),
      api.searchProcedures.search(""),
      has("approvals") ? api.approveAssignment.getPendingApprovals() : Promise.resolve(undefined),
      has("review") ? api.reviewRevision.getReviewQueue() : Promise.resolve(undefined),
    ]);
    const facts: [string, string][] = [];
    if (me.projects.length) facts.push(["Projects", me.projects.map((p) => `${demo ? p.projectCode : `${projectName(p.projectCode)} (${p.projectCode})`}, ${spaced(p.role)}`).join(". ")]);
    if (me.orgRoles.length) facts.push(["Roles", me.orgRoles.map(spaced).join(", ")]);
    const reads = has("record") || has("review") || has("publish") || has("evidence") || has("book");
    if (demo || reads)
      facts.push([
        "In force",
        inForce.map((v) => (demo ? `${v.versionId} (${v.scopeInstallationId ?? "global"})` : `${v.procedureTitle}, version ${v.versionNo}${v.scopeInstallationId ? `, ${siteName(v.scopeInstallationId)}` : ""}`)).join(demo ? ", " : ". ") || "None",
      ]);

    if (approvals)
      return {
        heading: approvals.length === 1 ? "1 assignment waits for your decision" : `${approvals.length} assignments wait for your decision`,
        items: approvals.map((a) => ({ key: a.assignmentId, title: a.specialistName, detail: `${fmtSlot(a.slot)}. ${demo ? a.installationId : siteName(a.installationId)}`, flow: "approvals" as const })),
        empty: "Nothing waits for your decision. Bookings for your projects appear here once confirmed.",
        facts,
      };
    if (queue)
      return {
        heading: queue.length === 1 ? "1 version waits for your review" : `${queue.length} versions wait for your review`,
        items: queue.map((v) => ({ key: v.versionId, title: `${v.procedureTitle}, version ${v.versionNo}`, detail: v.versionId, flow: "review" as const })),
        empty: "Your review queue is clear.",
        facts,
      };
    if (has("record")) {
      const open = me.assignments.filter((a) => a.status !== "Completed" && a.status !== "Cancelled");
      return {
        heading: open.length === 1 ? "1 assignment to work" : `${open.length} assignments to work`,
        items: open.map((a) => ({ key: a.assignmentId, title: demo ? `${a.projectCode}, ${a.installationId}` : siteName(a.installationId), detail: `${fmtSlot(a.slot)}. ${demo ? spaced(a.status) : statusLabel(a.status)}`, flow: "record" as const })),
        empty: "No open assignments. Once a project manager books you and the client approves, the slot shows here.",
        facts,
      };
    }
    return { heading: "Nothing waits on you", items: [], empty: demo ? `${persona.hint}.` : "Nothing needs your attention.", facts };
  }, [persona.nexusId, demo]);
}

export function Overview({ actions = true, children }: { actions?: boolean; children?: ReactNode }) {
  const persona = usePersona();
  const { demo } = useMode();
  const href = useHref();
  const overview = useOverview();
  const [first, ...rest] = persona.flows;

  if (overview.loading) return <Skeleton className="h-44 rounded-xl" />;
  if (overview.error) return <Refusal failure={overview.error} title="The overview could not be loaded" />;
  const o = overview.data!;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-bold">{o.heading}</CardTitle>
            {o.items.length > 0 && demo && <CardDescription>{persona.hint}.</CardDescription>}
          </CardHeader>
          <CardContent>
            {o.items.length ? (
              <ul className="divide-y divide-hairline">
                {o.items.map((i) => (
                  <li key={i.key} className="first:pt-0">
                    {i.flow ? (
                      <Link href={href(i.flow)} className="group -mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{i.title}</span>
                          <span className="block text-sm text-muted-foreground">{i.detail}</span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-snappy group-hover:translate-x-0.5" aria-hidden="true" />
                      </Link>
                    ) : (
                      <div className="py-2.5">
                        <p className="font-medium">{i.title}</p>
                        <p className="text-sm text-muted-foreground">{i.detail}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{o.empty}</p>
            )}
            {actions && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href={href(first!)}>{FLOWS[first!].label}</Link>
                </Button>
                {rest.map((f) => (
                  <Button key={f} variant="outline" asChild>
                    <Link href={href(f)}>{FLOWS[f].label}</Link>
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        {children}
      </div>
      {o.facts.length > 0 && (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm font-bold">At a glance</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-2 text-sm">
              {o.facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function FlowList() {
  const persona = usePersona();
  const { demo } = useMode();
  const href = useHref();
  return (
    <ul className="divide-y divide-hairline">
      {persona.flows.map((f) => (
        <li key={f}>
          <Link href={href(f)} className="group -mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">
                {FLOWS[f].label}{demo && <span className="text-sm font-normal text-muted-foreground"> {FLOWS[f].uc}</span>}
              </span>
              <span className="block text-sm text-muted-foreground">{BLURB[f]}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-snappy group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

