"use client";

import Link from "next/link";
import { useState } from "react";
import type { TimeSlot } from "@/shared";
import { api } from "@/api/client.ts";
import { RoleAvatar } from "@/components/brand.tsx";
import { useConfirm } from "@/components/confirm.tsx";
import { useHref, useMode } from "@/components/mode.tsx";
import { Empty, Field, Flow, Loading, Rows, Section, Pending } from "@/components/flow.tsx";
import { Receipt } from "@/components/receipt.tsx";
import { Refusal } from "@/components/refusal.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useAction, useLoad } from "@/hooks/use-api.ts";
import { useReveal } from "@/hooks/use-reveal.ts";
import { cite } from "@/lib/mode.ts";
import { nameOf, SPECIALISTS } from "@/lib/personas.ts";
import { projectName, SITES, siteName, skillName } from "@/lib/sites.ts";
import type { ExceptionMap } from "@/lib/rules.ts";
import { at, dayLabel, fmtDate, fmtSlot } from "@/lib/time.ts";

const SLOTS = {
  am: { label: "Morning, 08:00 to 12:00", make: (d: number) => ({ start: at(d, "08:00"), end: at(d, "12:00") }) },
  pm: { label: "Afternoon, 13:00 to 17:00", make: (d: number) => ({ start: at(d, "13:00"), end: at(d, "17:00") }) },
  day: { label: "Full day, 08:00 to 17:00", make: (d: number) => ({ start: at(d, "08:00"), end: at(d, "17:00") }) },
  three: { label: "Three days, 08:00 to 17:00", make: (d: number) => ({ start: at(d, "08:00"), end: at(d + 2, "17:00") }) },
};

const EXCEPTIONS: ExceptionMap = {
  BR7: { ref: "UC08 4a", text: "Overlapping slot confirmed first by another office." },
  BR8: { ref: "UC08 4b", text: "Certificate expires within the slot." },
  BR13: { ref: "UC09", text: "The client has not authorised this specialist." },
  "403": { ref: "UC08 pre", text: "Requester must be the project's manager." },
  "503": { ref: "UC09, A14", text: "Directory unavailable: suitability cannot be checked, so access is refused." },
};

export function Book() {
  const href = useHref();
  const { demo } = useMode();
  const confirm = useConfirm();
  const me = useLoad(() => api.me(), []);
  const managed = me.data?.projects.filter((p) => p.role === "ProjectManager").map((p) => p.projectCode) ?? [];
  const projects = managed.length ? managed : ["PRJ-NW-101"];

  const [projectCode, setProject] = useState<string>("");
  const project = projectCode || projects[0]!;
  const [installationId, setInstallation] = useState("");
  const site = installationId && SITES[project]?.some((s) => s.id === installationId) ? installationId : SITES[project]![0]!.id;
  const [skill, setSkill] = useState("NDT");
  const [day, setDay] = useState(1);
  const [slotKey, setSlotKey] = useState<keyof typeof SLOTS>("am");

  const [asked, setAsked] = useState<{ slot: TimeSlot; skill: string; project: string; site: string } | null>(null);
  const find = useAction((q: NonNullable<typeof asked>) => api.bookSpecialist.findSuitableSpecialists(q.project, q.site, q.skill, q.slot));
  const book = useAction((nexusId: string, q: NonNullable<typeof asked>) => api.bookSpecialist.bookSpecialist(nexusId, q.project, q.site, q.skill, q.slot));
  const [picked, setPicked] = useState("");
  const listRef = useReveal<HTMLDivElement>(find.data);

  const search = () => {
    const q = { slot: SLOTS[slotKey].make(day), skill, project, site };
    setAsked(q);
    book.reset();
    find.run(q);
  };
  const tryBook = (nexusId: string) => {
    if (!asked) return;
    setPicked(nexusId);
    book.run(nexusId, asked);
  };
  const askBook = (nexusId: string) => {
    if (!asked) return;
    confirm.ask({
      title: `Book ${nameOf(nexusId)}?`,
      description: `${fmtSlot(asked.slot)} at ${siteName(asked.site)}, ${skillName(asked.skill).toLowerCase()}. The client representative is asked to approve before site access is issued.`,
      confirm: `Book ${nameOf(nexusId).split(" ")[0]}`,
      onConfirm: () => tryBook(nexusId),
    });
  };

  const listed = new Set(find.data?.map((c) => c.nexusId));
  const notListed = asked ? SPECIALISTS.filter((s) => s.skills.includes(asked.skill) && !listed.has(s.nexusId)) : [];

  const form = (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        search();
      }}
    >
      <Field id="project" label="Project">
        <Select value={project} onValueChange={setProject}>
          <SelectTrigger id="project" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {projects.map((p) => (
                <SelectItem key={p} value={p}>
                  {demo ? p : projectName(p)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field id="site" label="Installation">
        <Select value={site} onValueChange={setInstallation}>
          <SelectTrigger id="site" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {SITES[project]!.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <Field id="skill" label="Skill">
          <Select value={skill} onValueChange={setSkill}>
            <SelectTrigger id="skill" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="NDT">Non-destructive testing</SelectItem>
                <SelectItem value="PV">Pressure vessel</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field id="day" label="Day">
          <Select value={String(day)} onValueChange={(v) => setDay(Number(v))}>
            <SelectTrigger id="day" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {dayLabel(d)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field id="slot" label="Slot" hint={demo ? "Site time in UTC, as the seed story is dated." : "Times are UTC."}>
        <Select value={slotKey} onValueChange={(v) => setSlotKey(v as keyof typeof SLOTS)}>
          <SelectTrigger id="slot" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {Object.entries(SLOTS).map(([k, s]) => (
                <SelectItem key={k} value={k}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Button type="submit" size="lg" disabled={find.busy}>
        {find.busy ? "Checking suitability" : "Find suitable specialists"}
      </Button>
    </form>
  );

  const outcome = book.error ? (
    <Refusal failure={book.error} exceptions={EXCEPTIONS} title={`${nameOf(picked)} was not booked`}>
      <Button variant="outline" onClick={book.reset}>
        Choose another specialist or slot
      </Button>
    </Refusal>
  ) : book.data && asked ? (
    <Receipt
      status={`201 Created, ${book.data.status}`}
      plainStatus="Booked, waiting for client approval"
      title={`${nameOf(picked)} is booked`}
      rows={[
        { label: demo ? "Assignment" : "Reference", value: book.data.assignmentId, mono: true },
        { label: "Slot", value: fmtSlot(asked.slot) },
        { label: "Site", value: demo ? `${asked.project}, ${asked.site}` : `${siteName(asked.site)}, ${projectName(asked.project)}`, mono: demo },
        { label: "Next", value: `Waiting for the client representative's approval${cite("UC10")}` },
      ]}
    >
      <Button variant="outline" onClick={search}>
        Book another
      </Button>
      {demo && (
        <Button variant="ghost" asChild>
          <Link href={href("approvals")}>Open approvals</Link>
        </Button>
      )}
    </Receipt>
  ) : null;

  const results =
    find.busy ? (
      <Section title={demo ? "Checking role, employment, client authorisation, certification and availability" : "Checking who is available"}>
        <Loading />
      </Section>
    ) : find.error ? (
      <Refusal failure={find.error} exceptions={EXCEPTIONS} title="Suitability could not be checked">
        <Button variant="outline" onClick={search}>
          Try again
        </Button>
      </Refusal>
    ) : find.data && asked ? (
      <div ref={listRef} className="grid scroll-mt-20 gap-6">
        <Section title={`${find.data.length} suitable`} aside={fmtSlot(asked.slot)}>
          {find.data.length === 0 ? (
            <Empty>Nobody passes every check for this slot{cite("UC08 2a")}. Change the day or slot and search again.</Empty>
          ) : (
            <Rows>
              {find.data.map((c) => (
                <li key={c.nexusId} className="flex items-center gap-3 py-3">
                  <RoleAvatar role="Specialist" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{c.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {c.inspectionsCompleted} inspections, certificate to {fmtDate(c.certifiedUntil)}
                    </span>
                  </span>
                  <Button disabled={book.busy} onClick={() => askBook(c.nexusId)}>
                    {book.busy && picked === c.nexusId ? "Booking" : "Book"}
                  </Button>
                </li>
              ))}
            </Rows>
          )}
        </Section>
        {demo && notListed.length > 0 && (
          <Section title="Not on the list">
            <p className="pt-2 text-sm text-muted-foreground">These specialists hold the skill but failed a check. Booking one anyway asks the server, which names the rule.</p>
            <Rows>
              {notListed.map((s) => (
                <li key={s.nexusId} className="flex items-center gap-3 py-3">
                  <RoleAvatar role="Specialist" className="opacity-70" />
                  <span className="min-w-0 flex-1 font-medium">{s.name}</span>
                  <Button variant="outline" disabled={book.busy} onClick={() => tryBook(s.nexusId)}>
                    {book.busy && picked === s.nexusId ? "Asking" : "Book anyway"}
                  </Button>
                </li>
              ))}
            </Rows>
          </Section>
        )}
      </div>
    ) : (
      <Pending>
        {demo ? (
          <>Choose the installation, skill and slot, then search. The server checks in order: role, employment, client authorisation{cite("BR13")}, certification{cite("BR8")} and availability{cite("BR7")}.</>
        ) : (
          "Choose the installation, skill and slot, then search. Only specialists who are authorised by the client, certified for the whole slot and free at that time are listed."
        )}
      </Pending>
    );

  return (
    <Flow
      title="Book a specialist"
      trace="UC08 Book Specialist, includes UC09. Figure 9. IBookSpecialist"
      form={form}
      result={
        <>
          {outcome}
          {!book.data && results}
          {confirm.dialog}
        </>
      }
    />
  );
}
