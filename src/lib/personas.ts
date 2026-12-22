export type FlowId = "book" | "approvals" | "review" | "publish" | "record" | "evidence" | "exception";

export interface Persona {
  nexusId: string;
  name: string;
  role: string;
  org: string;
  flows: FlowId[];
  hint: string;
}

export const PERSONAS: Persona[] = [
  { nexusId: "nx-grace", name: "Dilini Jayawardena", role: "Project Manager, Nuwarawewa compressor inspection programme", org: "Asterion", flows: ["book", "evidence"], hint: "Book Nuwan tomorrow morning (refused, BR7) or afternoon (allowed), then open evidence for R-1" },
  { nexusId: "nx-hiro", name: "Kasun Wickramasinghe", role: "Project Manager, Ceylon Ridge turbine survey", org: "Asterion", flows: ["book", "evidence"], hint: "Holds Nuwan tomorrow morning. Evidence for R-1 is refused because it is not his project" },
  { nexusId: "nx-nadia", name: "Fathima Rizwan", role: "Client Representative", org: "Nuwarawewa Energy", flows: ["approvals"], hint: "Approve Tharushi's assignment, or one Dilini just booked" },
  { nexusId: "nx-owen", name: "Ruwan Fernando", role: "Client Representative", org: "Ceylon Ridge Power", flows: ["approvals"], hint: "Sees only Ceylon Ridge's assignments" },
  { nexusId: "nx-jaya", name: "Jaya Silva", role: "Specialist", org: "Asterion", flows: ["record"], hint: "Today's assignment is suspended, so a record is stored and flagged (BR5)" },
  { nexusId: "nx-lena", name: "Tharushi Gunasekara", role: "Partner engineer", org: "Haputale Partners", flows: ["record"], hint: "Not client-approved yet, so a record is refused (BR5) until Fathima approves" },
  { nexusId: "nx-marco", name: "Nuwan Bandara", role: "Specialist", org: "Asterion", flows: ["record"], hint: "Booked by Ceylon Ridge tomorrow morning" },
  { nexusId: "nx-chen", name: "Arjun Sivakumar", role: "Reviewer", org: "Asterion", flows: ["review"], hint: "Version 4 waits on his review. Try the old copy for BR3" },
  { nexusId: "nx-ben", name: "Shehan Dissanayake", role: "Reviewer", org: "Asterion", flows: ["review"], hint: "Already approved version 4" },
  { nexusId: "nx-dina", name: "Sanduni Herath", role: "Reviewer and Author", org: "Asterion", flows: ["review"], hint: "Wrote the change in version 4, so her review is refused (BR2)" },
  { nexusId: "nx-elena", name: "Nirmala Abeysekera", role: "Knowledge Steward", org: "Asterion", flows: ["publish", "evidence"], hint: "Publish version 4 once Arjun approves (refused before, BR3), then open evidence for R-1" },
  { nexusId: "nx-isla", name: "Ishara Weerasinghe", role: "Supervisor, Nuwarawewa compressor inspection programme", org: "Asterion", flows: ["exception"], hint: "Granted EX-1. Grant a new exception after a call from site" },
];

export const SPECIALISTS = [
  { nexusId: "nx-jaya", name: "Jaya Silva", skills: ["NDT", "PV"] },
  { nexusId: "nx-lena", name: "Tharushi Gunasekara", skills: ["NDT"] },
  { nexusId: "nx-kwame", name: "Lahiru Karunaratne", skills: ["NDT"] },
  { nexusId: "nx-marco", name: "Nuwan Bandara", skills: ["NDT"] },
];

export const nameOf = (nexusId: string) =>
  PERSONAS.find((p) => p.nexusId === nexusId)?.name ?? SPECIALISTS.find((p) => p.nexusId === nexusId)?.name ?? nexusId;

export const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
