"use client";

import Link from "next/link";
import { useState } from "react";
import type { AssignmentView } from "@/shared";
import { api } from "@/api/client.ts";
import { useConfirm } from "@/components/confirm.tsx";
import { useHref, useMode } from "@/components/mode.tsx";
import { Empty, Field, Flow, Loading, Pending } from "@/components/flow.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { DateTimeField } from "@/components/date-time-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import { usePersona } from "@/components/session.tsx";
import { rememberRecord } from "@/lib/records.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { fmtSlot, fromInputValue, nowIso, toInputValue } from "@/lib/time.ts";
import { cite, isDemo } from "@/lib/mode.ts";
import { statusLabel } from "@/lib/plain.ts";
import { siteName } from "@/lib/sites.ts";

const EXCEPTIONS: ExceptionMap = {
  BR5: { ref: "UC13 4b", text: "Not valid at the start: referred to the supervisor. The record stays on this device." },
  BR12: { ref: "UC13 4", text: "The exception named was not valid when the inspection started." },
  "403": { ref: "UC13 pre", text: "Only the specialist on the assignment submits its record." },
  "404": { ref: "UC13 pre", text: "The assignment, version or exception named does not exist." },
};

// Made on the device, so a retry resends the same id and BR10 hands back the first record.
const newSubmissionId = (nexusId: string) => `SUB-${nexusId.replace("nx-", "").toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

export function RecordInspection() {
  const href = useHref();
  const { demo } = useMode();
  const confirm = useConfirm();
  const persona = usePersona();
  const me = useLoad(() => api.me(), []);
  const versions = useLoad(() => api.searchProcedures.search(""), []);
  const assignments = (me.data?.assignments ?? []).filter((a) => a.status !== "Cancelled");

  const [assignmentId, setAssignmentId] = useState("");
  const rank = (a: AssignmentView) => (a.status === "ClientApproved" ? 0 : a.status === "Confirmed" ? 1 : a.status === "Proposed" ? 2 : a.status === "Completed" ? 3 : 4);
  const preferred = [...assignments].sort((a, b) => rank(a) - rank(b) || a.slot.start.localeCompare(b.slot.start))[0];
  const assignment: AssignmentView | undefined = assignments.find((a) => a.assignmentId === assignmentId) ?? (demo ? assignments.at(-1) : preferred);
  const scoped = versions.data?.find((v) => v.scopeInstallationId && v.scopeInstallationId === assignment?.installationId);
  const fallback = scoped ?? versions.data?.find((v) => !v.scopeInstallationId);
  const [versionChoice, setVersionChoice] = useState("");
  const versionId = versionChoice || fallback?.versionId || "";
  const [exceptionId, setExceptionId] = useState("");
  const [startedAt, setStartedAt] = useState(toInputValue(nowIso()));
  const [observations, setObservations] = useState("");
  const [signedBy, setSignedBy] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [submissionId, setSubmissionId] = useState(() => newSubmissionId(persona.nexusId));

  const submit = useAction(() =>
    api.recordInspection.submitInspectionRecord(submissionId, {
      assignmentId: assignment!.assignmentId,
      versionId,
      exceptionId: exceptionId.trim() || null,
      startedAt: fromInputValue(startedAt),
      observations,
      signature: signedBy.trim() ? `${signedBy.trim()}, signed on device at ${nowIso()}` : null,
    }).then((r) => (rememberRecord(r.recordId), r)),
  );

  const askSubmit = () => {
    if (!signedBy.trim()) return void submit.run();
    confirm.ask({
      title: "Submit the signed record?",
      description: `${signedBy.trim()} has signed for the client. Once stored, the signed record is locked: later findings are added as a new linked revision.`,
      confirm: "Submit record",
      onConfirm: () => void submit.run(),
    });
  };

  const startNew = () => {
    submit.reset();
    setSubmissionId(newSubmissionId(persona.nexusId));
    setObservations("");
    setSignedBy("");
    setAgreed(false);
    setStartedAt(toInputValue(nowIso()));
  };

  const form = me.loading ? (
    <Loading />
  ) : me.error ? (
    <Refusal failure={me.error} />
  ) : assignments.length === 0 ? (
    <Empty>{demo ? `${persona.name} has no assignments. Book this person first, then have the client approve.` : "You have no assignments yet. They appear here once a project manager books you and the client approves."}</Empty>
  ) : (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        askSubmit();
      }}
    >
      <Field id="asg" label="Assignment" hint={assignment ? `${demo ? assignment.status : statusLabel(assignment.status)}, ${fmtSlot(assignment.slot)}` : undefined}>
        <Select value={assignment?.assignmentId} onValueChange={setAssignmentId}>
          <SelectTrigger id="asg" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {assignments.map((a) => (
                <SelectItem key={a.assignmentId} value={a.assignmentId}>
                  {demo ? `${a.assignmentId}, ${a.installationId}, ${a.status}` : `${siteName(a.installationId)}, ${fmtSlot(a.slot)}`}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field id="ver" label="Procedure version used" hint={`The version downloaded to this device. The record stays linked to it${cite("BR5")}.`}>
        <Select value={versionId} onValueChange={setVersionChoice}>
          <SelectTrigger id="ver" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {versions.data?.map((v) => (
                <SelectItem key={v.versionId} value={v.versionId}>
                  {demo ? `${v.versionId}, version ${v.versionNo}, ${v.scopeInstallationId ?? "global"}` : `${v.procedureTitle}, version ${v.versionNo}${v.scopeInstallationId ? `, ${siteName(v.scopeInstallationId)}` : ""}`}
                </SelectItem>
              ))}
              {demo && <SelectItem value="PT-v1">PT-v1, version 1, superseded</SelectItem>}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <Field id="start" label="Started at, UTC">
          <DateTimeField id="start" label="Started at" value={startedAt} onChange={setStartedAt} />
        </Field>
        <Field id="exc" label="Exception, if any" hint={demo ? undefined : "Only if your supervisor gave you an exception id."}>
          <Input id="exc" value={exceptionId} onChange={(e) => setExceptionId(e.target.value)} placeholder={demo ? "EX-1" : undefined} autoCapitalize="characters" autoComplete="off" className="font-mono" />
        </Field>
      </div>
      <Field id="obs" label="Observations">
        <Textarea id="obs" value={observations} onChange={(e) => setObservations(e.target.value)} rows={4} required placeholder="Readings, drop over the hold, defects found" />
      </Field>
      <Field id="sig" label="Client signature" hint={demo ? `The client representative signs on this device. The server stores a signed hash and locks the revision${cite("BR11")}.` : "The client representative signs on this device. A signed record is locked."}>
        <Input id="sig" value={signedBy} onChange={(e) => setSignedBy(e.target.value)} placeholder="Name of the person signing" />
      </Field>
      {!demo && signedBy.trim() && (
        <div className="grid gap-3">
          <div className="flex h-12 items-end border-b border-foreground pb-1.5 font-mono text-lg" aria-label={`Signature: ${signedBy.trim()}`}>
            {signedBy.trim()}
          </div>
          <div className="flex items-start gap-3 text-sm leading-snug">
            <Checkbox id="agree" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5 size-5" />
            <label htmlFor="agree" className="min-h-6">
              I have read the findings and sign for the client. A signed record is locked.
            </label>
          </div>
        </div>
      )}
      {demo && (
        <div className="grid gap-1 border-y border-hairline py-2 text-sm">
          <span className="text-muted-foreground">Submission id, made on this device</span>
          <span className="font-mono">{submissionId}</span>
        </div>
      )}
      <Button type="submit" size="lg" disabled={submit.busy || !observations.trim() || (!demo && !!signedBy.trim() && !agreed)}>
        {submit.busy ? "Sending" : "Submit record"}
      </Button>
    </form>
  );

  const r = submit.data;
  const outcome = submit.error ? (
    <Refusal failure={submit.error} exceptions={EXCEPTIONS} title="The record was not accepted">
      <Button variant="outline" onClick={submit.reset}>
        Edit and send again
      </Button>
    </Refusal>
  ) : r ? (
    <Receipt
      tone={r.flagged ? "flag" : "ok"}
      status={r.created ? `201 Created${r.flagged ? ", flagged" : ""}` : `200 OK, already received${cite("BR10")}`}
      plainStatus={r.created ? (r.flagged ? "Stored and flagged for review" : "Stored") : "Already stored"}
      title={r.created ? (r.flagged ? `Record ${r.recordId} stored and flagged` : !demo && signedBy.trim() ? `Record ${r.recordId} stored and locked` : `Record ${r.recordId} stored`) : `Record ${r.recordId} was already stored`}
      rows={[
        { label: "Record", value: r.recordId, mono: true },
        ...(demo ? [{ label: "Submission id", value: submissionId, mono: true }] : []),
        ...(!demo && signedBy.trim() ? [{ label: "Signed by", value: signedBy.trim() }] : []),
        { label: "Flag", value: r.flagReason ?? "None" },
        {
          label: "Meaning",
          value: r.created
            ? r.flagged
              ? `Stored under the version it used, and flagged for review${cite("UC13 4a")}.`
              : `Stored and linked to the exact version used. The signed revision is locked${cite("BR11")}.`
            : `The same submission id was sent again, so the existing receipt came back and nothing was stored twice${cite("UC13 3b")}.`,
        },
      ]}
    >
      {demo && (
        <Button variant="outline" disabled={submit.busy} onClick={() => submit.run()}>
          Send the same submission again
        </Button>
      )}
      <Button variant="ghost" onClick={startNew}>
        New record
      </Button>
      {(demo || persona.flows.includes("evidence")) && (
        <Button variant="ghost" asChild>
          <Link href={href("evidence")}>Evidence</Link>
        </Button>
      )}
    </Receipt>
  ) : (
    <Pending>
      {isDemo() ? (
        <>Submitting sends PUT /api/inspection-records/{"{submissionId}"}. Sending the same record again is safe: the server answers with the record it already holds{cite("BR10")}.</>
      ) : (
        "If the connection drops, send the record again. It is never stored twice."
      )}
    </Pending>
  );

  return (
    <Flow
      title="Submit inspection record"
      trace="UC13 Submit Inspection Record. Figure 12. IRecordInspection"
      form={form}
      result={
        <>
          {outcome}
          {confirm.dialog}
        </>
      }
    />
  );
}
