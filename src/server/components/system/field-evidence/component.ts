import type { DateTime, EvidenceReport, SubmissionReceipt, TimeSlot } from "@/shared";
import type { IAuditLog } from "../../business/audit-log/interface.ts";
import type { IPersonMgt } from "../../business/person-mgr/interface.ts";
import type { IProcedureMgt } from "../../business/procedure-mgr/interface.ts";
import type { IProjectMgt } from "../../business/project-mgr/interface.ts";
import type { IDirectory } from "../../external/corporate-directory/interface.ts";
import { nowOf, type Clock } from "../../../lib/clock.ts";
import { sha256 } from "../../../lib/hash.ts";
import { Forbidden, NotFound, RuleViolation } from "../../../lib/errors.ts";
import type { IProduceEvidence, IRecordInspection } from "./interface.ts";

export interface FieldEvidenceDeps {
  projectMgt: IProjectMgt;
  procedureMgt: IProcedureMgt;
  personMgt: IPersonMgt;
  directory: IDirectory;
  auditLog: IAuditLog;
  clock: Clock;
}

// The other 3 of the 18 CW1 operations: exceptions, inspection records and the evidence report.
export class FieldEvidence implements IRecordInspection, IProduceEvidence {
  readonly #d: FieldEvidenceDeps;

  constructor(deps: FieldEvidenceDeps) {
    this.#d = deps;
  }

  async grantException(supervisorId: string, projectCode: string, versionId: string, sectionId: string, reason: string, window: TimeSlot) {
    const { projectMgt, procedureMgt } = this.#d;
    if (!(await projectMgt.getProject(projectCode))) throw new NotFound("Project", projectCode);
    const now = nowOf(this.#d.clock);
    if (!(await projectMgt.hasRole(supervisorId, projectCode, "Supervisor", now))) {
      throw new Forbidden(`${supervisorId} is not a Supervisor on ${projectCode}`, "BR12");
    }
    const content = await procedureMgt.getVersionContent(versionId);
    if (!content) throw new NotFound("Version", versionId);
    if (!content.sections.some((s) => s.sectionId === sectionId)) throw new NotFound("Section", sectionId);

    const exceptionId = await projectMgt.addException(
      projectCode,
      { authoriserId: supervisorId, versionId, sectionId, reason, validFrom: window.start, validTo: window.end },
      now,
    );
    await this.#d.auditLog.append(supervisorId, "grantException", exceptionId, now);
    return exceptionId;
  }

  async submitInspectionRecord(
    specialistId: string,
    submissionId: string,
    assignmentId: string,
    versionId: string,
    exceptionId: string | null,
    startedAt: DateTime,
    observations: string,
    signature: string | null,
    previousRevisionId: string | null = null,
  ): Promise<SubmissionReceipt> {
    const { projectMgt, personMgt, procedureMgt } = this.#d;

    // BR10: a repeated submissionId just hands back the record we already stored.
    const existing = await projectMgt.findBySubmissionId(submissionId);
    if (existing) {
      const owner = await personMgt.getAssignment(existing.assignmentId);
      if (owner?.nexusId !== specialistId) throw new Forbidden("This submission identifier belongs to another specialist");
      return { recordId: existing.recordId, created: false, flagged: existing.flagged, flagReason: existing.flagReason };
    }

    const assignment = await personMgt.getAssignment(assignmentId);
    if (!assignment) throw new NotFound("Assignment", assignmentId);
    if (assignment.nexusId !== specialistId) throw new Forbidden(`${specialistId} is not the specialist on ${assignmentId}`);
    const version = await procedureMgt.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (exceptionId && !(await projectMgt.getException(exceptionId))) throw new NotFound("Exception", exceptionId);

    // BR5 looks at the assignment as it stood when the inspection started, not as it is now.
    const history = await personMgt.getStatusHistory(assignmentId);
    const statusAtStart = history.filter((h) => h.at <= startedAt).at(-1)?.status;
    if (statusAtStart !== "ClientApproved" && statusAtStart !== "Suspended") {
      throw new RuleViolation("BR5", `Assignment ${assignmentId} was not client-approved when the inspection started, so it is referred to the supervisor`);
    }
    if (!version.inForceFrom || version.inForceFrom > startedAt) {
      throw new RuleViolation("BR5", `Version ${versionId} was not in force when the inspection started, so it is referred to the supervisor`);
    }

    // Suspensions and superseded versions, before or after the start, don't block the record: it gets stored with a BR5 flag.
    const flags: string[] = [];
    if (statusAtStart === "Suspended") flags.push("started under a suspended assignment");
    else if (history.some((h) => h.at > startedAt && h.status === "Suspended")) flags.push("assignment suspended after the start");
    if (version.supersededAt && version.supersededAt <= startedAt) flags.push("started on a version no longer in force");
    else if (version.supersededAt) flags.push("version superseded after the start");

    const now = nowOf(this.#d.clock);
    // BR11: signing stores a hash, and from then on this revision is locked.
    const signed = signature ? sha256(`${startedAt}\n${observations}\n${signature}`) : null;
    const flagReason = flags.length ? `BR5: ${flags.join("; ")}` : null;
    const recordId = await projectMgt.addInspectionRecord(assignment.projectCode, {
      submissionId,
      assignmentId,
      versionId,
      exceptionId,
      previousRevisionId,
      startedAt,
      observations,
      signedHash: signed,
      signedAt: signed ? now : null,
      flagged: flags.length > 0,
      flagReason,
    });
    await this.#d.auditLog.append(specialistId, "submitInspectionRecord", recordId, now);
    return { recordId, created: true, flagged: flags.length > 0, flagReason };
  }

  async getEvidence(requesterId: string, recordId: string): Promise<EvidenceReport> {
    const { projectMgt, personMgt, procedureMgt, directory } = this.#d;
    const record = await projectMgt.getInspectionRecord(recordId);
    if (!record) throw new NotFound("Inspection record", recordId);
    const project = await projectMgt.getProject(record.projectCode);
    if (!project) throw new NotFound("Project", record.projectCode);

    const isManager = await projectMgt.hasRole(requesterId, record.projectCode, "ProjectManager", nowOf(this.#d.clock));
    const isSteward = await personMgt.hasOrgRole(requesterId, "KnowledgeSteward");
    const authorised = await directory.isClientAuthorised(project.clientOrgId, requesterId);
    if (!isManager && !isSteward) throw new Forbidden(`${requesterId} must be a Project Manager of this project or a Knowledge Steward`);
    if (!authorised) throw new Forbidden(`${requesterId} is not authorised for this client's information`, "BR13");

    const assignment = await personMgt.getAssignment(record.assignmentId);
    if (!assignment) throw new NotFound("Assignment", record.assignmentId);
    const content = await procedureMgt.getVersionContent(record.versionId);
    if (!content) throw new NotFound("Version", record.versionId);
    const { version } = content;
    const [specialist, assignmentHistory, reviews, inForce, certifications, exception, history] = await Promise.all([
      personMgt.getPerson(assignment.nexusId),
      personMgt.getStatusHistory(assignment.assignmentId),
      procedureMgt.getReviews(record.versionId),
      procedureMgt.getVersionInForce(version.procedureId, assignment.installationId, record.startedAt),
      personMgt.getCertificationsAt(assignment.nexusId, record.startedAt),
      record.exceptionId ? projectMgt.getException(record.exceptionId) : null,
      this.#d.auditLog.getHistory(recordId),
    ]);

    const approval = assignmentHistory.find((h) => h.status === "ClientApproved");
    return {
      record,
      version: {
        versionId: version.versionId,
        procedureId: version.procedureId,
        procedureTitle: content.procedureTitle,
        versionNo: version.versionNo,
        status: version.status,
        scopeInstallationId: version.scopeInstallationId,
        contentHash: version.contentHash,
        approvedAt: version.approvedAt,
        inForceFrom: version.inForceFrom,
        sections: content.sections.map((s) => ({
          sectionId: s.sectionId,
          heading: s.heading,
          text: s.text,
          ownerOrgId: s.ownerOrgId,
          withdrawn: s.withdrawn,
        })),
      },
      reviews,
      exception,
      specialist: { nexusId: assignment.nexusId, name: specialist?.name ?? assignment.nexusId, certificationsAtStart: certifications },
      versionInForceAtStart: inForce && {
        versionId: inForce.versionId,
        procedureId: inForce.procedureId,
        procedureTitle: content.procedureTitle,
        versionNo: inForce.versionNo,
        status: inForce.status,
        scopeInstallationId: inForce.scopeInstallationId,
      },
      assignmentHistory,
      clientApproval: approval ? { approvedFor: assignment.assignmentId, at: approval.at } : null,
      history,
    };
  }
}
