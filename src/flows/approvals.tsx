"use client";

import { useState } from "react";
import type { AssignmentView, ClientDecision } from "@/shared";
import { api } from "@/api/client.ts";
import { useConfirm } from "@/components/confirm.tsx";
import { Empty, Flow, Loading, Rows, Section } from "@/components/flow.tsx";
import { useMode } from "@/components/mode.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { fmtSlot } from "@/lib/time.ts";
import { cite } from "@/lib/mode.ts";
import { SwitchPerson } from "@/components/switch-person.tsx";
import { siteName, skillName } from "@/lib/sites.ts";

const EXCEPTIONS: ExceptionMap = {
  BR13: {
    ref: "UC10 pre",
    text: "Only a client representative sees and decides on their own projects' assignments.",
  },
  "409": {
    ref: "UC10",
    text: "The assignment is no longer awaiting approval, so a second decision is refused.",
  },
};

export function Approvals() {
  const { demo } = useMode();
  const confirm = useConfirm();
  const list = useLoad(() => api.approveAssignment.getPendingApprovals(), []);
  const [chosen, setChosen] = useState<{
    a: AssignmentView;
    decision: ClientDecision;
  } | null>(null);
  const decide = useAction((a: AssignmentView, decision: ClientDecision) =>
    api.approveAssignment.recordClientDecision(a.assignmentId, decision),
  );

  const act = async (a: AssignmentView, decision: ClientDecision) => {
    setChosen({ a, decision });
    if (await decide.run(a, decision)) list.reload();
  };
  const askDecision = (a: AssignmentView, decision: ClientDecision) =>
    confirm.ask({
      title: decision === "Approve" ? `Approve ${a.specialistName}?` : `Reject ${a.specialistName}?`,
      description:
        decision === "Approve"
          ? `${fmtSlot(a.slot)} at ${siteName(a.installationId)}. Site access is issued for this one assignment only.`
          : `${fmtSlot(a.slot)} at ${siteName(a.installationId)}. The assignment is cancelled and the project manager books a replacement.`,
      confirm: decision === "Approve" ? "Approve" : "Reject",
      onConfirm: () => void act(a, decision),
    });

  const outcome = decide.error ? (
    <Refusal
      failure={decide.error}
      exceptions={EXCEPTIONS}
      title="The decision was not recorded"
    >
      <Button variant="outline" onClick={() => (decide.reset(), list.reload())}>
        Refresh the queue
      </Button>
    </Refusal>
  ) : decide.data && chosen ? (
    <Receipt
      status={`200 OK, ${decide.data.status}`}
      plainStatus={chosen.decision === "Approve" ? "Approved" : "Rejected"}
      title={
        chosen.decision === "Approve"
          ? `${chosen.a.specialistName} is approved`
          : `${chosen.a.specialistName} is rejected`
      }
      rows={[
        { label: demo ? "Assignment" : "Reference", value: chosen.a.assignmentId, mono: true },
        { label: "Slot", value: fmtSlot(chosen.a.slot) },
        {
          label: "Effect",
          value:
            chosen.decision === "Approve"
              ? `Site access can now be issued. The approval names this one assignment${cite("BR9")}.`
              : `The assignment is cancelled, and the project manager books a replacement${cite("UC11")}.`,
        },
      ]}
    />
  ) : null;

  const queue = list.loading ? (
    <Loading />
  ) : list.error ? (
    <Refusal
      failure={list.error}
      exceptions={EXCEPTIONS}
      title="No approval queue for this person"
      className="border-t-0 pt-3"
    >
      <SwitchPerson />
    </Refusal>
  ) : list.data!.length === 0 ? (
    <Empty>
      {demo
        ? "Nothing waits for your decision. Bookings made for your projects appear here as Confirmed."
        : "Nothing waits for your decision. New bookings for your projects appear here."}
    </Empty>
  ) : (
    <Rows>
      {list.data!.map((a) => (
        <li
          key={a.assignmentId}
          className="grid gap-3 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
        >
          <div className="min-w-0">
            <p className="font-medium">{a.specialistName}</p>
            <p className="text-sm text-muted-foreground">{fmtSlot(a.slot)}</p>
            <p className="text-sm text-muted-foreground">
              {siteName(a.installationId)}, {skillName(a.skillCode).toLowerCase()}
            </p>
            {demo && (
              <p className="font-mono text-xs text-muted-foreground">
                {a.assignmentId}, {a.projectCode}, {a.installationId}, {a.skillCode}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button disabled={decide.busy} onClick={() => (demo ? void act(a, "Approve") : askDecision(a, "Approve"))}>
              Approve
            </Button>
            <Button
              variant="outline"
              disabled={decide.busy}
              onClick={() => (demo ? void act(a, "Reject") : askDecision(a, "Reject"))}
            >
              Reject
            </Button>
          </div>
        </li>
      ))}
    </Rows>
  );

  return (
    <Flow
      title="Approve assignments"
      trace="UC10 Approve Assignment. IApproveAssignment"
      intro="Assignments confirmed for your organisation's projects. Approving one issues site access for that assignment only."
      form={
        <>
          <Section
            title="Waiting for your decision"
            aside={list.data ? `${list.data.length} waiting` : undefined}
          >
            {queue}
          </Section>
          {outcome}
          {confirm.dialog}
        </>
      }
    />
  );
}
