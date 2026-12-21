import type { ClientSession } from "mongoose";
import type {
  Assignment,
  AssignmentStatus,
  AssignmentView,
  Certification,
  DateTime,
  OrgRole,
  Person,
  SpecialistCandidate,
  StatusChange,
  TimeSlot,
} from "@/shared";
import type { Store } from "../../../db/connection.ts";
import { cmp, dateOf } from "../../../lib/docs.ts";
import { toDateTime } from "../../../lib/clock.ts";
import { InvalidState, NotFound, RuleViolation, TooManyAttempts, Unauthenticated } from "../../../lib/errors.ts";
import { DUMMY_HASH, verifyPassword } from "../../../lib/password.ts";
import { newId } from "../../../lib/ids.ts";
import type { IPersonMgt } from "./interface.ts";
import { BOOKED, type AssignmentDoc, type CertificationDoc, type PersonMgrModels } from "./schema.ts";

const toAssignment = (d: AssignmentDoc): Assignment => ({
  assignmentId: d._id,
  nexusId: d.nexusId,
  projectCode: d.projectCode,
  installationId: d.installationId,
  skillCode: d.skillCode,
  slot: { start: d.slotStart, end: d.slotEnd },
  status: d.status,
  accessIssued: d.accessIssued,
  replacesId: d.replacesId ?? null,
});

const toCertification = (d: CertificationDoc): Certification => ({
  certificateNo: d._id,
  nexusId: d.nexusId,
  skillCode: d.skillCode,
  validFrom: d.validFrom,
  validTo: d.validTo,
});

const transitions: Record<AssignmentStatus, AssignmentStatus[]> = {
  Proposed: ["Confirmed", "Cancelled"],
  Confirmed: ["ClientApproved", "Suspended", "Cancelled"],
  ClientApproved: ["Completed", "Suspended", "Cancelled"],
  Suspended: ["Confirmed", "Cancelled"],
  Cancelled: [],
  Completed: [],
};

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const BAD_LOGIN = "Email or password is not right";

const BR7_MESSAGE = (nexusId: string) => `${nexusId} is already booked for an overlapping slot`;

export class PersonMgr implements IPersonMgt {
  readonly #m: PersonMgrModels;
  readonly #store: Store;

  constructor(models: PersonMgrModels, store: Store) {
    this.#m = models;
    this.#store = store;
  }

  async verifyCredentials(email: string, password: string, at: DateTime) {
    const account = await this.#m.Account.findOne({ email: email.trim().toLowerCase() }).lean();
    if (!account) {
      // Unknown emails still pay for a hash, so response time doesn't give away which accounts exist.
      verifyPassword(password, DUMMY_HASH);
      throw new Unauthenticated(BAD_LOGIN);
    }
    if (account.lockedUntil && account.lockedUntil > at) throw new TooManyAttempts();
    if (verifyPassword(password, account.passwordHash)) {
      if (account.failedAttempts > 0 || account.lockedUntil) {
        await this.#m.Account.updateOne({ _id: account._id }, { $set: { failedAttempts: 0, lockedUntil: null } });
      }
      return account._id;
    }
    const failed = await this.#m.Account.findOneAndUpdate({ _id: account._id }, { $inc: { failedAttempts: 1 } }, { returnDocument: "after" }).lean();
    if (failed && failed.failedAttempts >= MAX_FAILURES) {
      const until = toDateTime(new Date(Date.parse(at) + LOCK_MINUTES * 60_000));
      await this.#m.Account.updateOne({ _id: account._id }, { $set: { failedAttempts: 0, lockedUntil: until } });
      throw new TooManyAttempts();
    }
    throw new Unauthenticated(BAD_LOGIN);
  }

  async getPerson(nexusId: string): Promise<Person | null> {
    const doc = await this.#m.Person.findById(nexusId).lean();
    if (!doc) return null;
    return {
      nexusId,
      name: doc.name,
      employerOrgId: doc.employerOrgId,
      orgRoles: [...doc.orgRoles].sort(cmp) as OrgRole[],
      sourceIds: [...doc.sourceIds].sort((a, b) => cmp(a.source, b.source)),
    };
  }

  async hasOrgRole(nexusId: string, role: OrgRole) {
    return Boolean(await this.#m.Person.exists({ _id: nexusId, orgRoles: role }));
  }

  async getPeopleWithOrgRole(role: OrgRole) {
    const people = await this.#m.Person.find({ orgRoles: role }, { _id: 1 }).lean();
    return people.map((p) => p._id).sort(cmp);
  }

  async isCertified(nexusId: string, skillCode: string, from: DateTime, to: DateTime) {
    return Boolean(await this.#m.Certification.exists({ nexusId, skillCode, validFrom: { $lte: dateOf(from) }, validTo: { $gte: dateOf(to) } }));
  }

  async getCertificationsAt(nexusId: string, at: DateTime) {
    const certs = await this.#m.Certification.find({ nexusId, validFrom: { $lte: dateOf(at) }, validTo: { $gte: dateOf(at) } }).lean();
    return certs.map(toCertification).sort((a, b) => cmp(a.skillCode, b.skillCode));
  }

  async isAvailable(nexusId: string, slot: TimeSlot, ignoreAssignmentId?: string, session?: ClientSession) {
    const clash = await this.#m.Assignment.exists({
      nexusId,
      status: { $in: BOOKED },
      slotStart: { $lt: slot.end },
      slotEnd: { $gt: slot.start },
      _id: { $ne: ignoreAssignmentId ?? "" },
    }).setOptions({ session });
    return !clash;
  }

  async findCertified(skillCode: string, slot: TimeSlot): Promise<SpecialistCandidate[]> {
    const certs = await this.#m.Certification
      .find({ skillCode, validFrom: { $lte: dateOf(slot.start) }, validTo: { $gte: dateOf(slot.end) } })
      .lean();
    const ids = certs.map((c) => c.nexusId);
    const [people, experience] = await Promise.all([
      this.#m.Person.find({ _id: { $in: ids } }).lean(),
      this.#m.Experience.find({ nexusId: { $in: ids }, skillCode }).lean(),
    ]);
    const name = new Map(people.map((p) => [p._id, p.name]));
    const done = new Map(experience.map((e) => [e.nexusId, e.inspectionsCompleted]));
    return certs
      .filter((c) => name.has(c.nexusId))
      .map((c) => ({
        nexusId: c.nexusId,
        name: name.get(c.nexusId)!,
        certificateNo: c._id,
        certifiedUntil: c.validTo,
        inspectionsCompleted: done.get(c.nexusId) ?? 0,
      }))
      .sort((a, b) => b.inspectionsCompleted - a.inspectionsCompleted || cmp(a.name, b.name));
  }

  // Bumping this doc makes two bookings for the same person collide, so BR7 holds even when they race.
  async #lockSchedule(nexusId: string, session: ClientSession) {
    await this.#m.Schedule.updateOne({ _id: nexusId }, { $inc: { revision: 1 } }, { upsert: true, session });
  }

  async addAssignment(
    nexusId: string,
    projectCode: string,
    installationId: string,
    skillCode: string,
    slot: TimeSlot,
    replacesId: string | null,
    at: DateTime,
  ) {
    if (!(await this.getPerson(nexusId))) throw new NotFound("Person", nexusId);
    if (!(slot.start < slot.end)) throw new InvalidState("A slot must end after it starts");
    if (!(await this.isCertified(nexusId, skillCode, slot.start, slot.end))) {
      throw new RuleViolation("BR8", `${nexusId} is not certified in ${skillCode} for the whole slot`);
    }

    const assignmentId = newId("A");
    await this.#store.transaction(async (session) => {
      await this.#lockSchedule(nexusId, session);
      let replaced: Assignment | null = null;
      if (replacesId) {
        replaced = await this.#assignmentIn(replacesId, session);
        if (!replaced) throw new NotFound("Assignment", replacesId);
        if (!["Confirmed", "ClientApproved", "Suspended"].includes(replaced.status)) {
          throw new InvalidState(`Assignment ${replacesId} is ${replaced.status} and cannot be replaced`);
        }
      }
      if (!(await this.isAvailable(nexusId, slot, replacesId ?? undefined, session))) {
        throw new RuleViolation("BR7", BR7_MESSAGE(nexusId));
      }
      if (replaced) {
        await this.#m.Assignment.updateOne(
          { _id: replaced.assignmentId },
          { $set: { status: "Cancelled", accessIssued: false }, $push: { history: { status: "Cancelled", at, reason: `Replaced by ${assignmentId}` } } },
          { session },
        );
      }
      await this.#m.Assignment.create(
        [
          {
            _id: assignmentId,
            nexusId,
            projectCode,
            installationId,
            skillCode,
            slotStart: slot.start,
            slotEnd: slot.end,
            status: "Confirmed",
            accessIssued: false,
            replacesId,
            history: [{ status: "Confirmed", at, reason: replacesId ? `Replaces ${replacesId}, client approval needed again` : null }],
          },
        ],
        { session },
      );
    });
    return assignmentId;
  }

  async #assignmentIn(assignmentId: string, session?: ClientSession) {
    const doc = await this.#m.Assignment.findById(assignmentId).session(session ?? null).lean();
    return doc ? toAssignment(doc) : null;
  }

  async setAssignmentStatus(assignmentId: string, status: AssignmentStatus, reason: string | null, at: DateTime) {
    const a = await this.getAssignment(assignmentId);
    if (!a) throw new NotFound("Assignment", assignmentId);
    if (!transitions[a.status].includes(status)) {
      throw new InvalidState(`An assignment cannot move from ${a.status} to ${status}`);
    }
    if (status === "Confirmed" && !(await this.isCertified(a.nexusId, a.skillCode, a.slot.start, a.slot.end))) {
      throw new RuleViolation("BR8", `${a.nexusId} is not certified in ${a.skillCode} for the whole slot`);
    }
    // BR9: site access comes only with client approval, and a cancel or suspension takes it away.
    const accessIssued = status === "ClientApproved" || (status === "Completed" && a.accessIssued);
    await this.#store.transaction(async (session) => {
      if (BOOKED.includes(status) && !BOOKED.includes(a.status)) {
        await this.#lockSchedule(a.nexusId, session);
        if (!(await this.isAvailable(a.nexusId, a.slot, assignmentId, session))) throw new RuleViolation("BR7", BR7_MESSAGE(a.nexusId));
      }
      await this.#m.Assignment.updateOne(
        { _id: assignmentId },
        { $set: { status, accessIssued }, $push: { history: { status, at, reason } } },
        { session },
      );
    });
  }

  async getAssignment(assignmentId: string) {
    return this.#assignmentIn(assignmentId);
  }

  async #views(docs: AssignmentDoc[]): Promise<AssignmentView[]> {
    const people = await this.#m.Person.find({ _id: { $in: [...new Set(docs.map((d) => d.nexusId))] } }).lean();
    const name = new Map(people.map((p) => [p._id, p.name]));
    return docs.map((d) => ({
      assignmentId: d._id,
      nexusId: d.nexusId,
      specialistName: name.get(d.nexusId) ?? "",
      projectCode: d.projectCode,
      installationId: d.installationId,
      skillCode: d.skillCode,
      slot: { start: d.slotStart, end: d.slotEnd },
      status: d.status,
    }));
  }

  async getAssignmentsAwaitingApproval(projectCodes: string[]) {
    if (projectCodes.length === 0) return [];
    const docs = await this.#m.Assignment.find({ status: "Confirmed", projectCode: { $in: projectCodes } }).sort({ slotStart: 1 }).lean();
    return this.#views(docs);
  }

  async getAssignmentsFor(nexusId: string) {
    const docs = await this.#m.Assignment.find({ nexusId }).sort({ slotStart: -1 }).lean();
    return this.#views(docs);
  }

  async getStatusHistory(assignmentId: string): Promise<StatusChange[]> {
    const doc = await this.#m.Assignment.findById(assignmentId).lean();
    return [...(doc?.history ?? [])]
      .sort((a, b) => cmp(a.at, b.at))
      .map((h) => ({ assignmentId, status: h.status, at: h.at, reason: h.reason ?? null }));
  }
}
