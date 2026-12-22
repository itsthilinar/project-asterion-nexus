"use client";

import { useState, type ReactNode } from "react";
import { Check, Printer, X } from "lucide-react";
import type { EvidenceReport } from "@/shared";
import { ApiFailure, api } from "@/api/client.ts";
import {
  Empty,
  Field,
  Flow,
  Loading,
  Section,
  Pending,
} from "@/components/flow.tsx";
import { useMode } from "@/components/mode.tsx";
import { Fingerprint } from "@/components/fingerprint.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { useAction } from "@/hooks/use-api.ts";
import { nameOf } from "@/lib/personas.ts";
import { rememberedRecords } from "@/lib/records.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { fmtStamp } from "@/lib/time.ts";
import { cn } from "@/lib/utils.ts";
import { cite, isDemo } from "@/lib/mode.ts";
import { statusLabel } from "@/lib/plain.ts";
import { projectName, skillName } from "@/lib/sites.ts";
import { SwitchPerson } from "@/components/switch-person.tsx";

const EXCEPTIONS: ExceptionMap = {
  BR13: {
    ref: "UC14 1a",
    text: "Requester not entitled to the client's information.",
  },
  "403": {
    ref: "UC14 1a",
    text: "Requester must be this project's manager or a Knowledge Steward.",
  },
  "404": { ref: "UC14 1", text: "No inspection record has this id." },
  "503": {
    ref: "UC14, A14",
    text: "Directory unavailable: entitlement cannot be checked, so the report is refused.",
  },
};

function Facts({ rows }: { rows: [string, ReactNode, boolean?][] }) {
  return (
    <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 py-3 text-sm">
      {rows.map(([k, v, mono]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd
            className={cn(
              "min-w-0 wrap-break-word",
              mono && "font-mono tabular wrap-anywhere",
            )}
          >
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const ACTION: Record<string, string> = {
  draftRevision: "drafted the revision",
  submitForReview: "submitted it for review",
  recordReview: "recorded a review",
  publishVersion: "published the version",
  createVariant: "created a variant",
  withdrawContribution: "withdrew a contribution",
  bookSpecialist: "booked the specialist",
  replaceSpecialist: "replaced the specialist",
  suspendAssignment: "suspended the assignment",
  recordClientDecision: "recorded the client's decision",
  grantException: "granted the exception",
  submitInspectionRecord: "submitted the record",
};

function Summary({ e }: { e: EvidenceReport }) {
  const inForce = !!e.versionInForceAtStart && e.versionInForceAtStart.versionId === e.version.versionId;
  const reviewed = e.reviews.length > 0 && e.reviews.every((r) => r.decision === "Approve" && r.contentHash === e.version.contentHash);
  const ex = e.exception;
  const exceptionOk = ex ? ex.validFrom <= e.record.startedAt && e.record.startedAt <= ex.validTo : true;
  const checks: [boolean, string, string][] = [
    [inForce, "The version used was the version in force when the inspection started.", "The version used was not the version in force when the inspection started."],
    [reviewed, "Every reviewer approved this exact version.", "The reviews do not all approve this exact version."],
    [exceptionOk, ex ? "The exception was valid when the inspection started." : "No exception was needed.", "The exception was not valid when the inspection started."],
    [e.specialist.certificationsAtStart.length > 0, "The specialist held a valid certificate at the start.", "The specialist held no valid certificate at the start."],
    [!!e.clientApproval, "The client had approved the specialist for this assignment.", "There is no client approval for this assignment."],
    [!!e.record.signedHash, "The record is signed and locked.", "The record is not signed."],
  ];
  return (
    <Section title="In short">
      <ul className="divide-y divide-hairline">
        {checks.map(([ok, yes, no]) => (
          <li key={yes} className="flex items-start gap-3 py-2.5 text-sm">
            {ok ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <X className="mt-0.5 size-4 shrink-0 text-refusal" aria-hidden="true" />}
            <span className={cn(!ok && "font-medium text-refusal")}>
              <span className="sr-only">{ok ? "Yes: " : "No: "}</span>
              {ok ? yes : no}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Report({ e }: { e: EvidenceReport }) {
  const { demo } = useMode();
  const differs =
    e.versionInForceAtStart &&
    e.versionInForceAtStart.versionId !== e.version.versionId;
  const ex = e.exception;
  const exValid = ex
    ? ex.validFrom <= e.record.startedAt && e.record.startedAt <= ex.validTo
    : null;
  return (
    <div className="grid grid-cols-1 gap-8">
      <Section
        title={`Record ${e.record.recordId}, revision ${e.record.revisionNo}`}
        mono={demo} aside={demo ? e.record.projectCode : projectName(e.record.projectCode)}
      >
        <Facts
          rows={[
            ["Started", fmtStamp(e.record.startedAt)],
            ["Specialist", demo ? `${e.specialist.name}, ${e.specialist.nexusId}` : e.specialist.name],
            ["Observations", e.record.observations],
            [
              "Signed",
              e.record.signedHash
                ? `${fmtStamp(e.record.signedAt)}, revision locked${cite("BR11")}`
                : "Not signed",
            ],
            ...(demo ? ([["Signed hash", e.record.signedHash ?? "None", true]] as [string, ReactNode, boolean][]) : []),
            [
              "Revises",
              e.record.previousRevisionId ?? "None, first revision",
              !!e.record.previousRevisionId,
            ],
            ["Flag", e.record.flagReason ?? "None"],
            ...(demo ? ([["Submission id", e.record.submissionId, true]] as [string, ReactNode, boolean][]) : []),
          ]}
        />
      </Section>

      <Section
        title={`Version used: ${e.version.versionId}`}
        aside={demo ? e.version.status : statusLabel(e.version.status)}
      >
        <Facts
          rows={[
            [
              "Procedure",
              `${e.version.procedureTitle}, version ${e.version.versionNo}`,
            ],
            ["Fingerprint", e.version.contentHash, true],
            ["Approved", fmtStamp(e.version.approvedAt)],
            [
              "In force at start",
              e.versionInForceAtStart ? (
                <span className={cn(differs && "font-semibold text-refusal")}>
                  {e.versionInForceAtStart.versionId}, version{" "}
                  {e.versionInForceAtStart.versionNo}
                  {differs ? ": not the version used" : ": the version used"}
                </span>
              ) : (
                "None"
              ),
            ],
          ]}
        />
        <ul className="divide-y divide-hairline border-t border-hairline">
          {e.version.sections.map((s) => (
            <li key={s.sectionId} className="py-2.5 text-sm">
              <p className="font-medium">
                {s.heading}
                {s.withdrawn && (
                  <span className="ml-2 font-mono text-xs text-refusal">
                    withdrawn, still shown{cite("BR6")}
                  </span>
                )}
              </p>
              <p className="mt-0.5 max-w-prose leading-relaxed">{s.text}</p>
              <p className="font-mono text-xs text-muted-foreground">
                owner {s.ownerOrgId}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Reviews of the version used" mono={demo} aside={cite("BR2, BR3").slice(2, -1) || undefined}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Reviewer</TableHead>
              <TableHead>Decision</TableHead>
              <TableHead className="pr-0">Fingerprint</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {e.reviews.map((r) => (
              <TableRow key={r.reviewId}>
                <TableCell className="pl-0">
                  <span className="block">{nameOf(r.reviewerId)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {fmtStamp(r.reviewedAt)}
                  </span>
                </TableCell>
                <TableCell>{r.decision}</TableCell>
                <TableCell
                  className={cn(
                    "pr-0 font-mono text-xs",
                    r.contentHash !== e.version.contentHash && "text-refusal",
                  )}
                >
                  {r.contentHash === e.version.contentHash
                    ? "matches"
                    : "differs"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      <Section
        title={ex ? `Exception ${ex.exceptionId}` : "Exception"}
        mono={demo} aside={cite("BR12").slice(2, -1) || undefined}
      >
        {ex ? (
          <Facts
            rows={[
              [
                "Authorised by",
                demo ? `${nameOf(ex.authoriserId)}, ${ex.authoriserId}` : nameOf(ex.authoriserId),
              ],
              ["Reason", ex.reason],
              ["Applies to", `${ex.versionId}, section ${ex.sectionId}`, true],
              [
                "Window",
                `${fmtStamp(ex.validFrom)} to ${fmtStamp(ex.validTo)}`,
              ],
              ["Valid at start", exValid ? "Yes" : "No"],
            ]}
          />
        ) : (
          <Empty>No exception was used.</Empty>
        )}
      </Section>

      <Section title="Qualification and approval at the start" mono={demo} aside={cite("BR8, BR9").slice(2, -1) || undefined}>
        <Facts
          rows={[
            [
              "Certificates",
              e.specialist.certificationsAtStart.length
                ? e.specialist.certificationsAtStart
                    .map(
                      (c) =>
                        `${c.certificateNo} ${demo ? c.skillCode : skillName(c.skillCode)}, to ${c.validTo}`,
                    )
                    .join(". ")
                : "None valid at the start",
            ],
            [
              "Client approval",
              e.clientApproval
                ? `${e.clientApproval.approvedFor}, ${fmtStamp(e.clientApproval.at)}`
                : "None",
            ],
          ]}
        />
        <ol className="divide-y divide-hairline border-t border-hairline font-mono text-xs leading-6 tabular">
          {e.assignmentHistory.map((h, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <span>
                {demo ? h.status : statusLabel(h.status)}
                {h.reason ? `, ${h.reason}` : ""}
              </span>
              <span className="text-muted-foreground">{fmtStamp(h.at)}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Audit history of the record">
        <ol className="divide-y divide-hairline font-mono text-xs leading-6 tabular">
          {e.history.map((h) => (
            <li
              key={h.eventId}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-2"
            >
              <span className="text-muted-foreground">{demo ? h.eventId : ""}</span>
              <span>
                {demo ? `${h.actorId} ${h.action}` : `${nameOf(h.actorId)} ${ACTION[h.action] ?? h.action}`}
              </span>
              <span className="text-muted-foreground">{fmtStamp(h.at)}</span>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

export function Evidence() {
  const { demo } = useMode();
  const [typed, setTyped] = useState(isDemo() ? "R-1" : "");
  const report = useAction((id: string) => api.produceEvidence.getEvidence(id));
  const picks = [...(demo ? ["R-1", "R-2"] : []), ...rememberedRecords()].filter(
    (v, i, a) => a.indexOf(v) === i,
  );
  const open = (id: string) => {
    setTyped(id);
    report.run(id);
  };

  const form = (
    <div className="grid gap-4">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) open(typed.trim());
        }}
      >
        <Field id="rid" label="Inspection record" className="flex-1">
          <Input
            id="rid"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={demo ? undefined : "R-1"}
            autoCapitalize="characters"
            autoComplete="off"
            className="font-mono"
          />
        </Field>
        <Button type="submit" disabled={report.busy || !typed.trim()}>
          {report.busy ? "Building" : "Produce report"}
        </Button>
      </form>
      {!demo && <p className="-mt-2 text-xs text-muted-foreground">The record number shown when the record was stored, for example R-1.</p>}
      {picks.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Recent records">
          {picks.map((p) => (
            <Button
              key={p}
              variant="outline"
              className="font-mono"
              onClick={() => open(p)}
            >
              {p}
            </Button>
          ))}
        </div>
      )}
      {demo && (
        <p className="text-sm text-muted-foreground">
          R-1 is the disputed record: signed under exception EX-1 on version 1,
          which was superseded the next day.
        </p>
      )}
    </div>
  );

  if (!demo && report.data) {
    return (
      <div className="grid max-w-6xl gap-8">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-4xl">Evidence report</h1>
            <p className="mt-1 font-mono text-sm text-muted-foreground">Record {report.data.record.recordId}</p>
          </div>
          <div className="flex gap-2 print:hidden">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              Print or save as PDF
            </Button>
            <Button variant="outline" onClick={report.reset}>
              New report
            </Button>
          </div>
        </header>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-12">
          <div className="grid min-w-0 gap-8">
            <Summary e={report.data} />
            <Report e={report.data} />
          </div>
          <aside className="grid content-start gap-3 lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-xs text-muted-foreground">Fingerprint of the signed record</h2>
            {report.data.record.signedHash ? (
              <Fingerprint hash={report.data.record.signedHash} />
            ) : (
              <p className="text-sm text-muted-foreground">This record is not signed, so it has no fingerprint yet.</p>
            )}
            <p className="border-t border-hairline pt-3 text-sm leading-relaxed text-muted-foreground">
              The bars are drawn from the fingerprint. Any change to the record changes the pattern.
            </p>
          </aside>
        </div>
      </div>
    );
  }

  const result = report.busy ? (
    <Loading rows={4} />
  ) : report.error ? (
    <Refusal
      failure={report.error}
      exceptions={EXCEPTIONS}
      title={
        report.error instanceof ApiFailure && report.error.status === 403
          ? "No report for this person"
          : report.error instanceof ApiFailure && report.error.status === 404
            ? "No such record"
            : "The report could not be produced"
      }
    >
      {report.error instanceof ApiFailure && report.error.status === 403 ? (
        <SwitchPerson />
      ) : (
        <Button variant="outline" onClick={() => open(typed.trim())}>
          Try again
        </Button>
      )}
    </Refusal>
  ) : report.data ? (
    <div className="grid gap-8">
      <Summary e={report.data} />
      <Report e={report.data} />
    </div>
  ) : (
    <Pending>
      The report answers the client dispute: the exact version used, who
      approved it, any exception, and whether the specialist was qualified and
      approved at the start. Producing it changes nothing.
    </Pending>
  );

  return (
    <Flow
      title="Evidence report"
      trace="UC14 Produce Evidence Report. Figure 13. IProduceEvidence"
      form={form}
      result={result}
    />
  );
}
