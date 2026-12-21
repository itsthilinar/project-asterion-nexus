import type { DateTime, InspectionRecord, Project, ProjectRole, TemporaryException } from "@/shared";
import { cmp, dateOf, isDuplicateKey } from "../../../lib/docs.ts";
import { InvalidState, NotFound, RuleViolation } from "../../../lib/errors.ts";
import { newId } from "../../../lib/ids.ts";
import type { IProjectMgt, NewException, NewInspectionRecord } from "./interface.ts";
import type { ExceptionDoc, ProjectMgrModels, RecordDoc } from "./schema.ts";

const toException = (d: ExceptionDoc): TemporaryException => ({
  exceptionId: d._id,
  projectCode: d.projectCode,
  authoriserId: d.authoriserId,
  versionId: d.versionId,
  sectionId: d.sectionId,
  reason: d.reason,
  validFrom: d.validFrom,
  validTo: d.validTo,
});

const toRecord = (d: RecordDoc): InspectionRecord => ({
  recordId: d._id,
  submissionId: d.submissionId,
  projectCode: d.projectCode,
  assignmentId: d.assignmentId,
  versionId: d.versionId,
  exceptionId: d.exceptionId ?? null,
  previousRevisionId: d.previousRevisionId ?? null,
  revisionNo: d.revisionNo,
  startedAt: d.startedAt,
  observations: d.observations,
  signedHash: d.signedHash ?? null,
  signedAt: d.signedAt ?? null,
  flagged: d.flagged,
  flagReason: d.flagReason ?? null,
});

export class ProjectMgr implements IProjectMgt {
  readonly #m: ProjectMgrModels;

  constructor(models: ProjectMgrModels) {
    this.#m = models;
  }

  async getProject(projectCode: string): Promise<Project | null> {
    const doc = await this.#m.Project.findById(projectCode).lean();
    if (!doc) return null;
    return {
      projectCode,
      title: doc.title,
      restricted: doc.restricted,
      clientOrgId: doc.clientOrgId,
      installationIds: [...doc.installationIds].sort(cmp),
    };
  }

  async hasRole(nexusId: string, projectCode: string, role: ProjectRole, at: DateTime) {
    const day = dateOf(at);
    return Boolean(
      await this.#m.Membership.exists({ nexusId, projectCode, role, from: { $lte: day }, $or: [{ to: null }, { to: { $gte: day } }] }),
    );
  }

  async getProjectsWithMember(nexusId: string, at: DateTime) {
    const day = dateOf(at);
    const rows = await this.#m.Membership.find({ nexusId, from: { $lte: day }, $or: [{ to: null }, { to: { $gte: day } }] }).lean();
    return [...new Set(rows.map((r) => r.projectCode))].sort(cmp);
  }

  async getProjectsForClient(clientOrgId: string) {
    const rows = await this.#m.Project.find({ clientOrgId }, { _id: 1 }).lean();
    return rows.map((r) => r._id).sort(cmp);
  }

  async addException(projectCode: string, e: NewException, at: DateTime) {
    if (!(await this.getProject(projectCode))) throw new NotFound("Project", projectCode);
    if (!(await this.hasRole(e.authoriserId, projectCode, "Supervisor", at))) {
      throw new RuleViolation("BR12", `${e.authoriserId} is not a Supervisor on ${projectCode}`);
    }
    if (!e.reason.trim()) throw new RuleViolation("BR12", "An exception needs a reason");
    if (!(e.validFrom < e.validTo)) throw new RuleViolation("BR12", "An exception needs a validity window that ends after it starts");
    const exceptionId = newId("EX");
    await this.#m.TemporaryException.create({
      _id: exceptionId,
      projectCode,
      authoriserId: e.authoriserId,
      versionId: e.versionId,
      sectionId: e.sectionId,
      reason: e.reason.trim(),
      validFrom: e.validFrom,
      validTo: e.validTo,
    });
    return exceptionId;
  }

  async getException(exceptionId: string) {
    const doc = await this.#m.TemporaryException.findById(exceptionId).lean();
    return doc ? toException(doc) : null;
  }

  async findBySubmissionId(submissionId: string) {
    const doc = await this.#m.InspectionRecord.findOne({ submissionId }).lean();
    return doc ? toRecord(doc) : null;
  }

  async getInspectionRecord(recordId: string) {
    const doc = await this.#m.InspectionRecord.findById(recordId).lean();
    return doc ? toRecord(doc) : null;
  }

  async addInspectionRecord(projectCode: string, rec: NewInspectionRecord) {
    const existing = await this.findBySubmissionId(rec.submissionId);
    if (existing) return existing.recordId;
    if (!(await this.getProject(projectCode))) throw new NotFound("Project", projectCode);

    if (rec.exceptionId) {
      const ex = await this.getException(rec.exceptionId);
      if (!ex || ex.projectCode !== projectCode) throw new NotFound("Exception", rec.exceptionId);
      if (!(ex.validFrom <= rec.startedAt && rec.startedAt < ex.validTo)) {
        throw new RuleViolation("BR12", `Exception ${rec.exceptionId} was not valid when the inspection started`);
      }
      if (ex.versionId !== rec.versionId) {
        throw new RuleViolation("BR12", `Exception ${rec.exceptionId} departs from a different version`);
      }
    }

    let revisionNo = 1;
    if (rec.previousRevisionId) {
      const previous = await this.getInspectionRecord(rec.previousRevisionId);
      if (!previous || previous.projectCode !== projectCode) throw new NotFound("Inspection record", rec.previousRevisionId);
      // BR11: at most one later revision per record. Corrections form one chain, never a fork.
      const successor = await this.#m.InspectionRecord.findOne({ previousRevisionId: rec.previousRevisionId }, { _id: 1 }).lean();
      if (successor) {
        throw new InvalidState(`Record ${rec.previousRevisionId} already has a later revision ${successor._id}`);
      }
      revisionNo = previous.revisionNo + 1;
    }
    if ((rec.signedHash == null) !== (rec.signedAt == null)) {
      throw new InvalidState("A signature needs both its hash and its time");
    }

    const recordId = newId("R");
    try {
      await this.#m.InspectionRecord.create({
        _id: recordId,
        submissionId: rec.submissionId,
        projectCode,
        assignmentId: rec.assignmentId,
        versionId: rec.versionId,
        exceptionId: rec.exceptionId,
        previousRevisionId: rec.previousRevisionId,
        revisionNo,
        startedAt: rec.startedAt,
        observations: rec.observations,
        signedHash: rec.signedHash,
        signedAt: rec.signedAt,
        flagged: rec.flagged,
        flagReason: rec.flagReason,
      });
    } catch (e) {
      if (isDuplicateKey(e)) {
        const raced = await this.findBySubmissionId(rec.submissionId);
        if (raced) return raced.recordId;
      }
      throw e;
    }
    return recordId;
  }

  async installationExists(installationId: string) {
    return Boolean(await this.#m.Installation.exists({ _id: installationId }));
  }

  async getRevisionChain(recordId: string) {
    const chain = new Map<string, RecordDoc>();
    let cursor: RecordDoc | null = await this.#m.InspectionRecord.findById(recordId).lean();
    while (cursor && !chain.has(cursor._id)) {
      chain.set(cursor._id, cursor);
      cursor = cursor.previousRevisionId ? await this.#m.InspectionRecord.findById(cursor.previousRevisionId).lean() : null;
    }
    let head = chain.get(recordId);
    while (head) {
      const next: RecordDoc | null = await this.#m.InspectionRecord.findOne({ previousRevisionId: head._id }).lean();
      if (!next || chain.has(next._id)) break;
      chain.set(next._id, next);
      head = next;
    }
    return [...chain.values()].map(toRecord).sort((a, b) => a.revisionNo - b.revisionNo);
  }
}
