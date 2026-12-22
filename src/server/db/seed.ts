import type { AssignmentStatus, OrgRole, ReviewDecision, VersionStatus } from "@/shared";
import { contentHash } from "../components/business/procedure-mgr/content-hash.ts";
import { sha256 } from "../lib/hash.ts";
import { hashPassword } from "../lib/password.ts";
import { ACCOUNTS, parseAccountPasswords } from "./accounts.ts";
import type { Db } from "./connection.ts";
import { allModels } from "../components/business/index.ts";

const DAY = 86_400_000;

// Seed dates are relative to today, so the story always looks recent.
export function seedClock(now: Date) {
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const at = (day: number, time = "00:00") => {
    const [h = 0, m = 0] = time.split(":").map(Number);
    return new Date(base + day * DAY + (h * 60 + m) * 60_000).toISOString().replace(".000Z", "Z");
  };
  return { at, date: (day: number) => at(day).slice(0, 10) };
}

export const TEXT = {
  isolation:
    "Isolate the compressor discharge line at valves V-101 and V-102, lock out, and vent to atmosphere through the flare header.",
  testV1: "Pressurise to 1.5 times design pressure and hold for 10 minutes. Accept if the pressure drop is under 1%.",
  testV2: "Pressurise to 1.5 times design pressure and hold for 30 minutes. Accept if the pressure drop is under 0.5%.",
  testV4:
    "Pressurise to 1.5 times design pressure in two stages, holding 10 minutes at 50% and 30 minutes at full pressure. Accept if the pressure drop is under 0.5%.",
  appendixNw2:
    "Nuwarawewa Terminal only: obtain a hot-work permit from the site control room and record the permit number before isolation.",
  disputedObservations:
    "Isolated at V-101 and V-103 under exception EX-1. Held 1.5 times design pressure for 10 minutes, drop 0.4%. Recommend return to service.",
  consolidatedObservations:
    "Second team retest: drop 0.6% over 30 minutes at 1.5 times design pressure. Flange F-12 weeping. Recommend replacing the F-12 gasket before restart.",
};

interface Revision {
  sectionId: string;
  authorId: string;
  text: string;
}

interface SeedVersion {
  versionId: string;
  versionNo: number;
  status: VersionStatus;
  baseVersionId?: string;
  scopeInstallationId?: string;
  revisions: Revision[];
  requiredReviewers: string[];
  reviews: { reviewerId: string; decision: ReviewDecision; at: string; comment: string }[];
  approvedAt?: string;
  inForceFrom?: string;
  supersededAt?: string;
}


// Replays the CW1 case: v1 superseded by v2, the disputed record R-1 under exception EX-1, and its revision R-2.
export async function seedWorld(db: Db, now: Date, passwords = parseAccountPasswords(process.env.ACCOUNT_PASSWORDS)) {
  const { at, date } = seedClock(now);
  const m = allModels(db.connection);

  const people: [string, string, string, OrgRole[], [string, string][]][] = [
    ["nx-amara", "Amara Perera", "ORG-AST", ["Author"], [["HR", "AST-1001"]]],
    ["nx-shehan", "Shehan Dissanayake", "ORG-AST", ["Reviewer"], [["HR", "AST-1002"]]],
    ["nx-arjun", "Arjun Sivakumar", "ORG-AST", ["Reviewer"], [["HR", "AST-1003"], ["HR-APAC", "SG-0457"]]],
    ["nx-sanduni", "Sanduni Herath", "ORG-AST", ["Reviewer", "Author"], [["HR", "AST-1004"]]],
    ["nx-nirmala", "Nirmala Abeysekera", "ORG-AST", ["KnowledgeSteward"], [["HR", "AST-1005"]]],
    ["nx-imran", "Imran Mohideen", "ORG-AST", ["RegionalLead"], [["HR", "AST-1006"]]],
    ["nx-dilini", "Dilini Jayawardena", "ORG-AST", [], [["HR", "AST-1007"]]],
    ["nx-kasun", "Kasun Wickramasinghe", "ORG-AST", [], [["HR", "AST-1008"]]],
    ["nx-ishara", "Ishara Weerasinghe", "ORG-AST", [], [["HR", "AST-1009"]]],
    ["nx-jaya", "Jaya Silva", "ORG-AST", [], [["HR", "AST-1010"]]],
    ["nx-lahiru", "Lahiru Karunaratne", "ORG-AST", [], [["HR", "AST-1011"]]],
    ["nx-nuwan", "Nuwan Bandara", "ORG-AST", [], [["HR", "AST-1012"]]],
    ["nx-tharushi", "Tharushi Gunasekara", "ORG-PTR", [], [["HR", "AST-0042"], ["PARTNER", "HP-117"]]],
    ["nx-malith", "Malith Gunawardena", "ORG-PTR", ["Author"], [["PARTNER", "HP-020"]]],
    ["nx-fathima", "Fathima Rizwan", "ORG-NWE", [], [["CLIENT-NWE", "NWE-77"]]],
    ["nx-ruwan", "Ruwan Fernando", "ORG-CRE", [], [["CLIENT-CRE", "CRE-12"]]],
  ];

  const procedure: SeedVersion[] = [
    {
      versionId: "PT-v1",
      versionNo: 1,
      status: "Superseded",
      revisions: [
        { sectionId: "SEC-ISO", authorId: "nx-amara", text: TEXT.isolation },
        { sectionId: "SEC-TEST", authorId: "nx-malith", text: TEXT.testV1 },
      ],
      requiredReviewers: ["nx-shehan", "nx-arjun"],
      reviews: [
        { reviewerId: "nx-shehan", decision: "Approve", at: at(-21, "10:00"), comment: "Matches the 2024 rig trials." },
        { reviewerId: "nx-arjun", decision: "Approve", at: at(-21, "14:30"), comment: "" },
      ],
      approvedAt: at(-20, "09:00"),
      inForceFrom: at(-20, "09:00"),
      supersededAt: at(-5, "09:00"),
    },
    {
      versionId: "PT-v2",
      versionNo: 2,
      status: "InForce",
      baseVersionId: "PT-v1",
      revisions: [
        { sectionId: "SEC-ISO", authorId: "nx-amara", text: TEXT.isolation },
        { sectionId: "SEC-TEST", authorId: "nx-malith", text: TEXT.testV2 },
      ],
      requiredReviewers: ["nx-shehan", "nx-arjun"],
      reviews: [
        { reviewerId: "nx-shehan", decision: "Approve", at: at(-6, "11:00"), comment: "Longer hold agreed after the Q3 incident review." },
        { reviewerId: "nx-arjun", decision: "Approve", at: at(-6, "16:00"), comment: "" },
      ],
      approvedAt: at(-5, "09:00"),
      inForceFrom: at(-5, "09:00"),
    },
    {
      versionId: "PT-v3-NW2",
      versionNo: 3,
      status: "InForce",
      baseVersionId: "PT-v2",
      scopeInstallationId: "INS-NW2",
      revisions: [
        { sectionId: "SEC-ISO", authorId: "nx-amara", text: TEXT.isolation },
        { sectionId: "SEC-TEST", authorId: "nx-malith", text: TEXT.testV2 },
        { sectionId: "SEC-APP-NW", authorId: "nx-imran", text: TEXT.appendixNw2 },
      ],
      requiredReviewers: ["nx-shehan", "nx-sanduni"],
      reviews: [
        { reviewerId: "nx-shehan", decision: "Approve", at: at(-3, "10:00"), comment: "" },
        { reviewerId: "nx-sanduni", decision: "Approve", at: at(-3, "15:00"), comment: "Permit step confirmed with the terminal." },
      ],
      approvedAt: at(-2, "09:00"),
      inForceFrom: at(-2, "09:00"),
    },
    {
      versionId: "PT-v4",
      versionNo: 4,
      status: "InReview",
      baseVersionId: "PT-v2",
      revisions: [
        { sectionId: "SEC-ISO", authorId: "nx-amara", text: TEXT.isolation },
        { sectionId: "SEC-TEST", authorId: "nx-sanduni", text: TEXT.testV4 },
      ],
      requiredReviewers: ["nx-shehan", "nx-arjun"],
      reviews: [{ reviewerId: "nx-shehan", decision: "Approve", at: at(-1, "12:00"), comment: "Staged hold is safer for old pipework." }],
    },
  ];

  const audit: [string, string, string, string][] = [
    ["nx-nirmala", "publishVersion", "PT-v1", at(-20, "09:00")],
    ["nx-dilini", "bookSpecialist", "A-JAYA-1", at(-9, "10:00")],
    ["nx-fathima", "recordClientDecision", "A-JAYA-1", at(-8, "15:00")],
    ["nx-ishara", "grantException", "EX-1", at(-6, "07:05")],
    ["nx-jaya", "submitInspectionRecord", "R-1", at(-6, "15:12")],
    ["nx-nirmala", "publishVersion", "PT-v2", at(-5, "09:00")],
    ["nx-dilini", "submitInspectionRecord", "R-2", at(-4, "16:40")],
    ["nx-nirmala", "publishVersion", "PT-v3-NW2", at(-2, "09:00")],
    ["nx-dilini", "bookSpecialist", "A-JAYA-2", at(-2, "11:00")],
    ["nx-fathima", "recordClientDecision", "A-JAYA-2", at(-1, "09:30")],
    ["nx-kasun", "bookSpecialist", "A-NUWAN-CR", at(-1, "14:00")],
    ["nx-dilini", "bookSpecialist", "A-THARUSHI-NW", at(-1, "16:00")],
    ["nx-dilini", "suspendAssignment", "A-JAYA-2", at(0, "06:00")],
  ];


  const hashOf = (v: SeedVersion) => contentHash(v.revisions);
  const assignment = (a: {
    assignmentId: string;
    nexusId: string;
    projectCode: string;
    installationId: string;
    skillCode: string;
    start: string;
    end: string;
    accessIssued: boolean;
    history: { status: AssignmentStatus; at: string; reason?: string }[];
  }) => ({
    _id: a.assignmentId,
    nexusId: a.nexusId,
    projectCode: a.projectCode,
    installationId: a.installationId,
    skillCode: a.skillCode,
    slotStart: a.start,
    slotEnd: a.end,
    status: a.history.at(-1)!.status,
    accessIssued: a.accessIssued,
    replacesId: null,
    history: a.history.map((h) => ({ status: h.status, at: h.at, reason: h.reason ?? null })),
  });

  await m.AuditLog.AuditEvent.insertMany(
    audit.map(([actorId, action, subjectId, when], i) => ({
      _id: `E-${String(i + 1).padStart(4, "0")}`,
      actorId,
      action,
      subjectId,
      at: when,
    })),
  );

  await m.ProjectMgr.Organisation.insertMany([
    { _id: "ORG-AST", name: "Asterion Global", kind: "Asterion" },
    { _id: "ORG-PTR", name: "Haputale Partners", kind: "Partner" },
    { _id: "ORG-NWE", name: "Nuwarawewa Energy", kind: "Client" },
    { _id: "ORG-CRE", name: "Ceylon Ridge Power", kind: "Client" },
  ]);
  await m.ProjectMgr.Installation.insertMany([
    { _id: "INS-NW1", site: "Nuwarawewa Compressor Station 1" },
    { _id: "INS-NW2", site: "Nuwarawewa Terminal" },
    { _id: "INS-CR1", site: "Ceylon Ridge Turbine Hall" },
  ]);
  await m.ProjectMgr.Project.insertMany([
    { _id: "PRJ-NW-101", title: "Nuwarawewa compressor inspection programme", restricted: true, clientOrgId: "ORG-NWE", installationIds: ["INS-NW1", "INS-NW2"] },
    { _id: "PRJ-CR-202", title: "Ceylon Ridge turbine survey", restricted: true, clientOrgId: "ORG-CRE", installationIds: ["INS-CR1"] },
  ]);
  await m.ProjectMgr.Membership.insertMany([
    { projectCode: "PRJ-NW-101", nexusId: "nx-dilini", role: "ProjectManager", from: date(-120), to: null },
    { projectCode: "PRJ-NW-101", nexusId: "nx-ishara", role: "Supervisor", from: date(-120), to: null },
    { projectCode: "PRJ-CR-202", nexusId: "nx-kasun", role: "ProjectManager", from: date(-90), to: null },
  ]);

  await m.PersonMgr.Skill.insertMany([
    { _id: "PV", name: "Pressure vessel inspection" },
    { _id: "NDT", name: "Non-destructive testing" },
  ]);
  await m.PersonMgr.Person.insertMany(
    people.map(([id, name, employer, roles, sources]) => ({
      _id: id,
      name,
      employerOrgId: employer,
      orgRoles: roles,
      sourceIds: sources.map(([source, sourceId]) => ({ source, sourceId })),
    })),
  );
  // No password in the repo: an account only gets created for people listed in ACCOUNT_PASSWORDS.
  await m.PersonMgr.Account.insertMany(
    ACCOUNTS.filter((a) => passwords[a.nexusId]).map((a) => ({
      _id: a.nexusId,
      email: a.email,
      passwordHash: hashPassword(passwords[a.nexusId]!),
    })),
  );
  await m.PersonMgr.Certification.insertMany([
    { _id: "CERT-PV-2201", nexusId: "nx-jaya", skillCode: "PV", validFrom: date(-400), validTo: date(300) },
    { _id: "CERT-NDT-3310", nexusId: "nx-jaya", skillCode: "NDT", validFrom: date(-200), validTo: date(500) },
    { _id: "CERT-NDT-1187", nexusId: "nx-lahiru", skillCode: "NDT", validFrom: date(-363), validTo: date(2) },
    { _id: "CERT-NDT-4021", nexusId: "nx-tharushi", skillCode: "NDT", validFrom: date(-150), validTo: date(400) },
    { _id: "CERT-NDT-2764", nexusId: "nx-nuwan", skillCode: "NDT", validFrom: date(-90), validTo: date(640) },
  ]);
  await m.PersonMgr.Experience.insertMany([
    { nexusId: "nx-jaya", skillCode: "PV", inspectionsCompleted: 42 },
    { nexusId: "nx-jaya", skillCode: "NDT", inspectionsCompleted: 30 },
    { nexusId: "nx-lahiru", skillCode: "NDT", inspectionsCompleted: 12 },
    { nexusId: "nx-tharushi", skillCode: "NDT", inspectionsCompleted: 25 },
    { nexusId: "nx-nuwan", skillCode: "NDT", inspectionsCompleted: 57 },
  ]);

  await m.ProcedureMgr.Procedure.insertMany([{ _id: "PROC-PT", title: "Pressure test of compressor pipework", discipline: "Mechanical" }]);
  await m.ProcedureMgr.Section.insertMany([
    { _id: "SEC-ISO", procedureId: "PROC-PT", heading: "Isolation and venting", ownerOrgId: "ORG-AST", reuseAllowed: true },
    { _id: "SEC-TEST", procedureId: "PROC-PT", heading: "Test pressure and hold time", ownerOrgId: "ORG-PTR", reuseAllowed: true },
    { _id: "SEC-APP-NW", procedureId: "PROC-PT", heading: "Appendix: Nuwarawewa Terminal permits", ownerOrgId: "ORG-NWE", reuseAllowed: false },
  ]);
  await m.ProcedureMgr.Version.insertMany(
    procedure.map((v) => ({
      _id: v.versionId,
      procedureId: "PROC-PT",
      versionNo: v.versionNo,
      status: v.status,
      contentHash: hashOf(v),
      approvedAt: v.approvedAt ?? null,
      inForceFrom: v.inForceFrom ?? null,
      supersededAt: v.supersededAt ?? null,
      baseVersionId: v.baseVersionId ?? null,
      scopeInstallationId: v.scopeInstallationId ?? null,
      scopeKey: v.scopeInstallationId ?? "",
    })),
  );
  await m.ProcedureMgr.Revision.insertMany(
    procedure.flatMap((v) => v.revisions.map((r) => ({ versionId: v.versionId, sectionId: r.sectionId, authorId: r.authorId, text: r.text }))),
  );
  await m.ProcedureMgr.RequiredReviewer.insertMany(
    procedure.flatMap((v) => v.requiredReviewers.map((reviewerId) => ({ versionId: v.versionId, reviewerId }))),
  );
  await m.ProcedureMgr.Review.insertMany(
    procedure.flatMap((v) =>
      v.reviews.map((r) => ({
        _id: `RV-${v.versionId}-${r.reviewerId}`,
        versionId: v.versionId,
        reviewerId: r.reviewerId,
        decision: r.decision,
        contentHash: hashOf(v),
        reviewedAt: r.at,
        comment: r.comment,
      })),
    ),
  );

  await m.PersonMgr.Assignment.insertMany([
    assignment({
      assignmentId: "A-JAYA-1", nexusId: "nx-jaya", projectCode: "PRJ-NW-101", installationId: "INS-NW1", skillCode: "PV",
      start: at(-6, "08:00"), end: at(-6, "17:00"), accessIssued: true,
      history: [
        { status: "Confirmed", at: at(-9, "10:00") },
        { status: "ClientApproved", at: at(-8, "15:00") },
        { status: "Completed", at: at(-6, "17:00") },
      ],
    }),
    assignment({
      assignmentId: "A-JAYA-2", nexusId: "nx-jaya", projectCode: "PRJ-NW-101", installationId: "INS-NW1", skillCode: "NDT",
      start: at(0, "08:00"), end: at(0, "16:00"), accessIssued: false,
      history: [
        { status: "Confirmed", at: at(-2, "11:00") },
        { status: "ClientApproved", at: at(-1, "09:30") },
        { status: "Suspended", at: at(0, "06:00"), reason: "Pending certification check" },
      ],
    }),
    assignment({
      assignmentId: "A-NUWAN-CR", nexusId: "nx-nuwan", projectCode: "PRJ-CR-202", installationId: "INS-CR1", skillCode: "NDT",
      start: at(1, "08:00"), end: at(1, "12:00"), accessIssued: false,
      history: [{ status: "Confirmed", at: at(-1, "14:00") }],
    }),
    assignment({
      assignmentId: "A-THARUSHI-NW", nexusId: "nx-tharushi", projectCode: "PRJ-NW-101", installationId: "INS-NW2", skillCode: "NDT",
      start: at(2, "09:00"), end: at(2, "13:00"), accessIssued: false,
      history: [{ status: "Confirmed", at: at(-1, "16:00") }],
    }),
  ]);

  await m.ProjectMgr.TemporaryException.insertMany([
    {
      _id: "EX-1",
      projectCode: "PRJ-NW-101",
      authoriserId: "nx-ishara",
      versionId: "PT-v1",
      sectionId: "SEC-ISO",
      reason: "Valve V-102 seized on site. Isolate at V-103 instead, confirmed by phone with the site lead.",
      validFrom: at(-6, "07:00"),
      validTo: at(-6, "18:00"),
    },
  ]);
  await m.ProjectMgr.InspectionRecord.insertMany([
    {
      _id: "R-1", submissionId: "SUB-JAYA-0001", projectCode: "PRJ-NW-101", assignmentId: "A-JAYA-1", versionId: "PT-v1",
      exceptionId: "EX-1", previousRevisionId: null, revisionNo: 1, startedAt: at(-6, "08:30"),
      observations: TEXT.disputedObservations,
      signedHash: sha256(`${at(-6, "08:30")}\n${TEXT.disputedObservations}`), signedAt: at(-6, "15:10"),
    },
    {
      _id: "R-2", submissionId: "SUB-TEAM2-0001", projectCode: "PRJ-NW-101", assignmentId: "A-JAYA-1", versionId: "PT-v2",
      exceptionId: null, previousRevisionId: "R-1", revisionNo: 2, startedAt: at(-4, "10:00"),
      observations: TEXT.consolidatedObservations, signedHash: null, signedAt: null,
    },
  ]);
}
