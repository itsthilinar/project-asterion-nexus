"use client";

import { useState } from "react";
import { api } from "@/api/client.ts";
import { useConfirm } from "@/components/confirm.tsx";
import { useMode } from "@/components/mode.tsx";
import {
  Empty,
  Field,
  Flow,
  Loading,
  Rows,
  Section,
} from "@/components/flow.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { fmtStamp } from "@/lib/time.ts";
import { cite, isDemo } from "@/lib/mode.ts";
import { statusLabel } from "@/lib/plain.ts";
import { siteName } from "@/lib/sites.ts";

const EXCEPTIONS: ExceptionMap = {
  BR3: {
    ref: "UC04 ext",
    text: "Refused without matching reviews: only an Approved version can be published.",
  },
  "403": {
    ref: "UC04 pre",
    text: "Only the Knowledge Steward publishes versions.",
  },
};

export function Publish() {
  const { demo } = useMode();
  const confirm = useConfirm();
  const [start] = useState(() => (isDemo() ? "PT-v4" : (new URLSearchParams(window.location.search).get("version") ?? "")));
  const [typed, setTyped] = useState(start);
  const [versionId, setVersionId] = useState(start);
  const version = useLoad(
    () => (versionId ? api.searchProcedures.getVersion(versionId) : Promise.resolve(null)),
    [versionId],
  );
  const inForce = useLoad(() => api.searchProcedures.search(""), []);
  const publish = useAction((id: string) =>
    api.publishVersion.publishVersion(id),
  );
  const v = version.data;

  const form = (
    <div className="grid gap-6">
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          publish.reset();
          setVersionId(typed.trim());
        }}
      >
        <Field id="vid" label="Version to publish" className="flex-1">
          <Input
            id="vid"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={demo ? undefined : "PT-v4"}
            autoCapitalize="characters"
            autoComplete="off"
            className="font-mono"
          />
        </Field>
        <Button type="submit" variant="outline">
          Open
        </Button>
      </form>
      {!demo && <p className="-mt-4 text-xs text-muted-foreground">The version id is on the reviewers&apos; approval, for example PT-v4.</p>}
      {version.loading ? (
        <Loading rows={2} />
      ) : version.error ? (
        <Refusal
          failure={version.error}
          title="The version could not be opened"
        />
      ) : v ? (
        <Section
          title={`${v.procedureTitle}, version ${v.versionNo}`}
          mono={demo} aside={v.scopeInstallationId ? (demo ? v.scopeInstallationId : siteName(v.scopeInstallationId)) : "Global"}
        >
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 py-3 text-sm">
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium">{demo ? v.status : statusLabel(v.status)}</dd>
            <dt className="text-muted-foreground">Approved</dt>
            <dd>{fmtStamp(v.approvedAt)}</dd>
            <dt className="text-muted-foreground">Fingerprint</dt>
            <dd className="font-mono break-all">{v.contentHash}</dd>
            <dt className="text-muted-foreground">Sections</dt>
            <dd>{v.sections.map((s) => s.heading).join(", ")}</dd>
          </dl>
          <Button
            size="lg"
            className="w-full"
            disabled={publish.busy || (!demo && v.status !== "Approved")}
            onClick={() => {
              const run = () => void publish.run(v.versionId).then((r) => r && (inForce.reload(), version.reload()));
              confirm.ask({
                title: `Publish version ${v.versionNo}?`,
                description: "It goes in force for its scope now. The version it replaces is superseded, and its content stays frozen.",
                confirm: `Publish version ${v.versionNo}`,
                onConfirm: run,
              });
            }}
          >
            {publish.busy ? "Publishing" : `Publish version ${v.versionNo}`}
          </Button>
          {!demo && v.status !== "Approved" && (
            <p className="pt-2 text-sm text-muted-foreground">
              {v.status === "InForce" ? "This version is already in force." : v.status === "Superseded" ? "This version has been superseded and cannot be published." : "This version cannot be published yet. It needs a matching approval from every required reviewer."}
            </p>
          )}
          <p className="pt-2 text-xs text-muted-foreground">
            Publishing supersedes the version in force for the same scope{cite("BR4")}.
            Approved content is frozen{cite("BR1")}.
          </p>
        </Section>
      ) : null}
    </div>
  );

  const outcome = publish.error ? (
    <Refusal
      failure={publish.error}
      exceptions={EXCEPTIONS}
      title="The version was not published"
    >
      <Button
        variant="outline"
        onClick={() => (publish.reset(), version.reload())}
      >
        {demo ? "Check the status again" : "Refresh"}
      </Button>
    </Refusal>
  ) : publish.data ? (
    <Receipt
      status={`200 OK, ${publish.data.status}`}
      plainStatus="Published"
      title={`${publish.data.versionId} is in force`}
      rows={[
        { label: "Version", value: publish.data.versionId, mono: true },
        { label: "In force from", value: fmtStamp(publish.data.inForceFrom) },
        {
          label: "Effect",
          value:
            `The previous version for this scope is now Superseded${cite("BR4")}. Records made under it keep it${cite("BR5")}.`,
        },
      ]}
    />
  ) : null;

  return (
    <Flow
      title="Publish a version"
      trace="UC04 Publish Version. Figure 11. IPublishVersion"
      form={form}
      result={
        <>
          {outcome}
          {confirm.dialog}
          <Section title="In force now" mono aside={isDemo() ? "GET /api/procedures" : undefined}>
            {inForce.loading ? (
              <Loading rows={2} />
            ) : inForce.error ? (
              <Refusal failure={inForce.error} />
            ) : inForce.data!.length === 0 ? (
              <Empty>No version is in force.</Empty>
            ) : (
              <Rows>
                {inForce.data!.map((s) => (
                  <li
                    key={s.versionId}
                    className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                  >
                    <span>
                      {s.procedureTitle}, version {s.versionNo}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {s.versionId}, {s.scopeInstallationId ? (demo ? s.scopeInstallationId : siteName(s.scopeInstallationId)) : "global"}
                    </span>
                  </li>
                ))}
              </Rows>
            )}
          </Section>
        </>
      }
    />
  );
}
