"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReviewDecision, VersionView } from "@/shared";
import { api } from "@/api/client.ts";
import { useConfirm } from "@/components/confirm.tsx";
import { useHref, useMode } from "@/components/mode.tsx";
import { usePersona } from "@/components/session.tsx";
import { Empty, Field, Flow, Loading, Rows, Section, Pending } from "@/components/flow.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { cn } from "@/lib/utils.ts";
import { cite, isDemo } from "@/lib/mode.ts";
import { statusLabel } from "@/lib/plain.ts";

const EXCEPTIONS: ExceptionMap = {
  BR3: { ref: "UC03 5a", text: "Fingerprint differs from the stored version: a different copy was reviewed." },
  BR2: { ref: "UC03 5b", text: "The reviewer wrote a changed section, so the steward assigns another reviewer." },
  "403": { ref: "UC03 pre", text: "Only a person with the Reviewer role records reviews." },
  "409": { ref: "UC03 pre", text: "The version is not in review, or this reviewer already reviewed it." },
};

const short = (hash: string) => `${hash.slice(0, 12)}…${hash.slice(-6)}`;

function VersionText({ v }: { v: VersionView }) {
  const { demo } = useMode();
  return (
    <Section title={`${v.procedureTitle}, version ${v.versionNo}`} aside={demo ? v.status : statusLabel(v.status)}>
      <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1 py-3 text-sm">
        <dt className="text-muted-foreground">Fingerprint</dt>
        <dd className="font-mono break-all">{v.contentHash}</dd>
        <dt className="text-muted-foreground">Version id</dt>
        <dd className="font-mono">{v.versionId}</dd>
      </dl>
      <Rows>
        {v.sections.map((s) => (
          <li key={s.sectionId} className="py-3">
            <p className="text-sm font-medium">{s.heading}</p>
            <p className="mt-1 max-w-prose text-sm leading-relaxed">{s.text}</p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {demo ? `${s.sectionId}, owner ${s.ownerOrgId}` : `Owner ${s.ownerOrgId}`}
            </p>
          </li>
        ))}
      </Rows>
    </Section>
  );
}

export function Review() {
  const href = useHref();
  const { demo } = useMode();
  const persona = usePersona();
  const confirm = useConfirm();
  const queue = useLoad(() => api.reviewRevision.getReviewQueue(), []);
  const [versionId, setVersionId] = useState("");
  const [typed, setTyped] = useState(isDemo() ? "PT-v4" : "");
  const open = useLoad(() => (versionId ? api.searchProcedures.getVersion(versionId) : Promise.resolve(null)), [versionId]);
  const older = useLoad(() => api.searchProcedures.getVersion("PT-v2").catch(() => null), []);
  const [copy, setCopy] = useState<"screen" | "email">("screen");
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [comment, setComment] = useState("");
  const submit = useAction((v: VersionView, hash: string) => api.reviewRevision.recordReview(v.versionId, hash, decision!, comment));

  const v = open.data ?? null;
  const hashSent = copy === "email" && older.data ? older.data.contentHash : v?.contentHash;

  const askReview = (version: VersionView, hash: string) =>
    confirm.ask({
      title: `Record ${decision === "Approve" ? "an approval" : "a rejection"} of version ${version.versionNo}?`,
      description: `Your review is tied to the exact copy you read (fingerprint ${short(hash)}). It cannot be changed afterwards.`,
      confirm: decision === "Approve" ? "Approve version" : "Reject version",
      onConfirm: () => void submit.run(version, hash).then((r) => r && (open.reload(), queue.reload())),
    });

  const pick = (id: string) => {
    submit.reset();
    setCopy("screen");
    setVersionId(id);
  };

  const left = (
    <div className="grid gap-6">
      <Section title="Your review queue">
        {queue.loading ? (
          <Loading rows={1} />
        ) : queue.error ? (
          <Refusal failure={queue.error} exceptions={EXCEPTIONS} title="No review queue for this person" />
        ) : queue.data!.length === 0 ? (
          <Empty>{demo ? "No version waits for your review. You can still open one by id below." : "No version waits for your review."}</Empty>
        ) : (
          <Rows>
            {queue.data!.map((q) => (
              <li key={q.versionId}>
                <button
                  type="button"
                  onClick={() => pick(q.versionId)}
                  aria-label={`Open ${q.procedureTitle}, version ${q.versionNo}`}
                  className={cn("flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left hover:bg-muted", versionId === q.versionId && "font-semibold")}
                >
                  <span>
                    {q.procedureTitle}, version {q.versionNo}
                    <span className="block font-mono text-xs font-normal text-muted-foreground">{demo ? `${q.versionId}, ${q.status}` : `${q.versionId}, ${statusLabel(q.status)}`}</span>
                  </span>
                  <span className="text-sm">Open</span>
                </button>
              </li>
            ))}
          </Rows>
        )}
      </Section>
      {demo && (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            pick(typed.trim());
          }}
        >
          <Field id="vid" label="Open a version by id" className="flex-1">
            <Input id="vid" value={typed} onChange={(e) => setTyped(e.target.value)} className="font-mono" autoCapitalize="characters" />
          </Field>
          <Button type="submit" variant="outline">
            Open
          </Button>
        </form>
      )}

      {v && (
        <div className="lg:hidden">
          <VersionText v={v} />
        </div>
      )}

      {v && v.status === "InReview" && (
        <form
          className="grid gap-4 border-t border-foreground pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (hashSent && decision) askReview(v, hashSent);
          }}
        >
          <h2 className="text-sm font-semibold">Your review of version {v.versionNo}</h2>
          {demo && (
          <Field
            id="copy"
            label="Copy you read"
            hint="The fingerprint of the copy you read is sent with the review. The emailed copy reproduces the CW1 incident where reviewers approved different copies."
          >
            <Select value={copy} onValueChange={(v) => setCopy(v as "screen" | "email")}>
              <SelectTrigger id="copy" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="screen">This screen, {short(v.contentHash)}</SelectItem>
                  {older.data && <SelectItem value="email">Copy emailed last week, {short(older.data.contentHash)}</SelectItem>}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          )}
          <fieldset className="grid gap-1.5">
            <legend className="text-sm font-medium">Decision</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["Approve", "Reject"] as const).map((d) => (
                <Button key={d} type="button" variant={decision === d ? "default" : "outline"} aria-pressed={decision === d} onClick={() => setDecision(d)}>
                  {d}
                </Button>
              ))}
            </div>
          </fieldset>
          <Field id="comment" label="Comment">
            <Textarea id="comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What you checked" rows={3} />
          </Field>
          <Button type="submit" size="lg" disabled={submit.busy || !decision}>
            {submit.busy ? "Recording" : "Record review"}
          </Button>
          {!decision && <p className="-mt-2 text-xs text-muted-foreground">Choose Approve or Reject to continue.</p>}
        </form>
      )}
    </div>
  );

  const outcome = submit.error ? (
    <Refusal failure={submit.error} exceptions={EXCEPTIONS} title="The review was not recorded">
      <Button variant="outline" onClick={() => (submit.reset(), setCopy("screen"))}>
        {demo ? "Review the copy on screen" : "Back to the review"}
      </Button>
    </Refusal>
  ) : submit.data && v ? (
    <Receipt
      status={`201 Created, version ${submit.data.versionStatus}`}
      plainStatus="Review recorded"
      title={submit.data.versionStatus === "Approved" ? `Version ${v.versionNo} is now Approved` : "Review recorded"}
      rows={[
        { label: "Review", value: submit.data.reviewId, mono: true },
        { label: "Fingerprint", value: short(hashSent ?? ""), mono: true },
        { label: "Decision", value: decision },
        {
          label: "Next",
          value:
            submit.data.versionStatus === "Approved"
              ? `Every required review carries this fingerprint${cite("BR3")}. The Knowledge Steward can publish it.`
              : "Waiting for the other required reviewer.",
        },
      ]}
    >
      {submit.data.versionStatus === "Approved" && (demo || persona.flows.includes("publish")) && (
        <Button variant="outline" asChild>
          <Link href={href("publish")}>Go to publish</Link>
        </Button>
      )}
    </Receipt>
  ) : null;

  const shown = open.loading && versionId ? (
    <Loading />
  ) : open.error ? (
    <Refusal failure={open.error} title="The version could not be opened" />
  ) : v ? (
    <>
      {v.status !== "InReview" && !submit.data && <Empty>Version {v.versionNo} is {demo ? v.status : statusLabel(v.status).toLowerCase()}, so it cannot be reviewed.</Empty>}
      <div className="hidden lg:block">
        <VersionText v={v} />
      </div>
    </>
  ) : (
    <Pending>Open a version from your queue to read its changed sections and fingerprint.</Pending>
  );

  return (
    <Flow
      title="Review a revision"
      trace="UC03 Review Revision. Figure 10. IReviewRevision"
      form={left}
      result={
        <>
          {outcome}
          {shown}
          {confirm.dialog}
        </>
      }
    />
  );
}
