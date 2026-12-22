"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { api } from "@/api/client.ts";
import { useConfirm } from "@/components/confirm.tsx";
import { useMode } from "@/components/mode.tsx";
import { Field, Flow, Loading, Pending } from "@/components/flow.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { DateTimeField } from "@/components/date-time-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { fmtStamp, fromInputValue, iso, toInputValue } from "@/lib/time.ts";
import { cite } from "@/lib/mode.ts";
import { projectName, siteName } from "@/lib/sites.ts";

const EXCEPTIONS: ExceptionMap = {
  BR12: { ref: "UC12", text: "Refused without the project Supervisor role, or without a valid reason, window, version and section." },
  "404": { ref: "UC12", text: "The version or section named does not exist." },
};

export function GrantException() {
  const { demo } = useMode();
  const confirm = useConfirm();
  const me = useLoad(() => api.me(), []);
  const projectCode = me.data?.projects.find((p) => p.role === "Supervisor")?.projectCode ?? "PRJ-NW-101";
  const [copied, setCopied] = useState(false);
  const versions = useLoad(() => api.searchProcedures.search(""), []);
  const [versionChoice, setVersionChoice] = useState("");
  const versionId = versionChoice || versions.data?.[0]?.versionId || "";
  const version = useLoad(() => (versionId ? api.searchProcedures.getVersion(versionId) : Promise.resolve(null)), [versionId]);
  const [sectionChoice, setSectionChoice] = useState("");
  const sectionId = sectionChoice && version.data?.sections.some((s) => s.sectionId === sectionChoice) ? sectionChoice : version.data?.sections[0]?.sectionId ?? "";
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState(() => toInputValue(iso(Date.now())));
  const [to, setTo] = useState(() => toInputValue(iso(Date.now() + 8 * 3_600_000)));
  const grant = useAction(() =>
    api.recordInspection.grantException(projectCode, versionId, sectionId, reason, { start: fromInputValue(from), end: fromInputValue(to) }),
  );

  const form = versions.loading ? (
    <Loading />
  ) : versions.error ? (
    <Refusal failure={versions.error} />
  ) : (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        confirm.ask({
          title: "Grant this exception?",
          description: `A specialist may depart from the chosen section between ${fmtStamp(fromInputValue(from))} and ${fmtStamp(fromInputValue(to))}. It is recorded under your name with the reason you gave.`,
          confirm: "Grant exception",
          onConfirm: () => void grant.run(),
        });
      }}
    >
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Project</span>
        {demo ? (
          <p className="font-mono text-sm">{projectCode}</p>
        ) : (
          <p className="text-sm">
            {projectName(projectCode)} <span className="font-mono text-xs text-muted-foreground">{projectCode}</span>
          </p>
        )}
      </div>
      <Field id="ver" label="Version">
        <Select value={versionId} onValueChange={setVersionChoice}>
          <SelectTrigger id="ver" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {versions.data!.map((v) => (
                <SelectItem key={v.versionId} value={v.versionId}>
                  {demo ? `${v.versionId}, version ${v.versionNo}, ${v.scopeInstallationId ?? "global"}` : `${v.procedureTitle}, version ${v.versionNo}${v.scopeInstallationId ? `, ${siteName(v.scopeInstallationId)}` : ""}`}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field id="sec" label="Section it departs from">
        <Select value={sectionId} onValueChange={setSectionChoice} disabled={!version.data}>
          <SelectTrigger id="sec" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {version.data?.sections.map((s) => (
                <SelectItem key={s.sectionId} value={s.sectionId}>
                  {s.heading}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field id="why" label="Reason" hint={`Often recorded by the supervisor after a phone call from site${cite("UC12")}.`}>
        <Textarea id="why" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} required placeholder={demo ? "Valve V-102 seized. Isolate at V-103 instead." : "Why the specialist may depart from this section"} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <Field id="from" label="Valid from, UTC">
          <DateTimeField id="from" label="Valid from" value={from} onChange={setFrom} />
        </Field>
        <Field id="to" label="Valid to, UTC">
          <DateTimeField id="to" label="Valid to" value={to} onChange={setTo} />
        </Field>
      </div>
      <Button type="submit" size="lg" disabled={grant.busy || !!grant.data || !reason.trim() || !sectionId}>
        {grant.busy ? "Recording" : "Grant exception"}
      </Button>
      {!grant.busy && !reason.trim() && !grant.data && <p className="-mt-2 text-xs text-muted-foreground">Add a reason to continue.</p>}
    </form>
  );

  const outcome = grant.error ? (
    <Refusal failure={grant.error} exceptions={EXCEPTIONS} title="The exception was not granted">
      <Button variant="outline" onClick={grant.reset}>
        Correct and try again
      </Button>
    </Refusal>
  ) : grant.data ? (
    <Receipt
      status="201 Created"
      plainStatus="Exception granted"
      title={`Exception ${grant.data.exceptionId} granted`}
      rows={[
        { label: "Exception", value: grant.data.exceptionId, mono: true },
        { label: "Applies to", value: demo ? `${versionId}, section ${sectionId}` : `${version.data?.procedureTitle ?? versionId}, ${version.data?.sections.find((s) => s.sectionId === sectionId)?.heading ?? sectionId}`, mono: demo },
        { label: "Window", value: `${fmtStamp(fromInputValue(from))} to ${fmtStamp(fromInputValue(to))}` },
        { label: "Next", value: `Give this id to the specialist. They enter it on the inspection record, and it must be valid when the inspection starts${cite("BR12")}.` },
      ]}
    >
      <Button
        variant="outline"
        onClick={() => {
          void navigator.clipboard?.writeText(grant.data!.exceptionId).then(() => setCopied(true));
        }}
      >
        <Copy aria-hidden="true" />
        {copied ? "Copied" : "Copy exception id"}
      </Button>
      <Button variant="ghost" onClick={() => (grant.reset(), setReason(""), setCopied(false))}>
        Grant another
      </Button>
    </Receipt>
  ) : (
    <Pending>An exception lets a specialist depart from one section of one version, for a time window, on the supervisor&apos;s authority. It is recorded with who authorised it and why, so the evidence report can show it later.</Pending>
  );

  return (
    <Flow
      title="Grant an exception"
      trace="UC12 Grant Temporary Exception. IRecordInspection.grantException"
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
