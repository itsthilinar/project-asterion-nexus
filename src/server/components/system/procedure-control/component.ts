import type { ResultList, VersionList, VersionStatus, VersionView } from "@/shared";
import type { IAuditLog } from "../../business/audit-log/interface.ts";
import type { IPersonMgt } from "../../business/person-mgr/interface.ts";
import type { IProcedureMgt, VersionContent } from "../../business/procedure-mgr/interface.ts";
import type { IProjectMgt } from "../../business/project-mgr/interface.ts";
import type { IDirectory } from "../../external/corporate-directory/interface.ts";
import { nowOf, type Clock } from "../../../lib/clock.ts";
import { Forbidden, InvalidState, NotFound, RuleViolation } from "../../../lib/errors.ts";
import type {
  IPublishVersion,
  IReviewRevision,
  IReviseProcedure,
  ISearchProcedures,
  PublicationReceipt,
  SectionEdit,
} from "./interface.ts";

export interface ProcedureControlDeps {
  procedureMgt: IProcedureMgt;
  personMgt: IPersonMgt;
  projectMgt: IProjectMgt;
  directory: IDirectory;
  auditLog: IAuditLog;
  clock: Clock;
}

const REQUIRED_REVIEWS = 2;

// 9 of the 18 CW1 operations. It only reaches business components through their interfaces.
export class ProcedureControl implements ISearchProcedures, IReviseProcedure, IReviewRevision, IPublishVersion {
  readonly #d: ProcedureControlDeps;

  constructor(deps: ProcedureControlDeps) {
    this.#d = deps;
  }

  async #requireRole(personId: string, ...roles: Parameters<IPersonMgt["hasOrgRole"]>[1][]) {
    for (const role of roles) if (await this.#d.personMgt.hasOrgRole(personId, role)) return;
    throw new Forbidden(`${personId} needs the ${roles.join(" or ")} role`);
  }

  // BR13: sections owned by an org that is a client with projects count as client restricted.
  async #restrictedOwners(content: VersionContent) {
    const owners = [...new Set(content.sections.map((s) => s.ownerOrgId))];
    const restricted: string[] = [];
    for (const org of owners) if ((await this.#d.projectMgt.getProjectsForClient(org)).length > 0) restricted.push(org);
    return restricted;
  }

  async #mayView(personId: string, content: VersionContent) {
    for (const org of await this.#restrictedOwners(content)) {
      if (!(await this.#d.directory.isClientAuthorised(org, personId))) return false;
    }
    return true;
  }

  async search(personId: string, query: string): Promise<ResultList> {
    const found = await this.#d.procedureMgt.searchVersions(query, nowOf(this.#d.clock));
    const visible: ResultList = [];
    for (const summary of found) {
      const content = await this.#d.procedureMgt.getVersionContent(summary.versionId);
      if (!content) continue;
      // If the Directory is down, skip that hit instead of failing the whole search (BR13).
      try {
        if (await this.#mayView(personId, content)) visible.push(summary);
      } catch (error) {
        if (!(error instanceof Error && error.name === "DirectoryUnavailable")) throw error;
      }
    }
    return visible;
  }

  async getVersion(personId: string, versionId: string): Promise<VersionView> {
    const content = await this.#d.procedureMgt.getVersionContent(versionId);
    if (!content) throw new NotFound("Version", versionId);
    if (!(await this.#mayView(personId, content))) {
      throw new Forbidden("This version contains client-restricted content you are not authorised to see", "BR13");
    }
    const { version } = content;
    return {
      versionId,
      procedureId: version.procedureId,
      procedureTitle: content.procedureTitle,
      versionNo: version.versionNo,
      status: version.status,
      scopeInstallationId: version.scopeInstallationId,
      contentHash: version.contentHash,
      approvedAt: version.approvedAt,
      inForceFrom: version.inForceFrom,
      sections: content.sections
        .filter((s) => !s.withdrawn)
        .map((s) => ({ sectionId: s.sectionId, heading: s.heading, text: s.text, ownerOrgId: s.ownerOrgId, withdrawn: false })),
    };
  }

  async draftRevision(authorId: string, procedureId: string, sectionChanges: SectionEdit[]) {
    await this.#requireRole(authorId, "Author");
    const now = nowOf(this.#d.clock);
    const base = (await this.#d.procedureMgt.getVersionInForce(procedureId, null, now))?.versionId ?? null;
    const versionId = await this.#d.procedureMgt.addVersion(
      procedureId,
      sectionChanges.map((c) => ({ ...c, authorId })),
      base,
      null,
    );
    await this.#d.auditLog.append(authorId, "draftRevision", versionId, now);
    return versionId;
  }

  async submitForReview(authorId: string, versionId: string) {
    await this.#requireRole(authorId, "Author", "RegionalLead");
    const { procedureMgt, personMgt } = this.#d;
    const version = await procedureMgt.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (version.status !== "Draft") throw new InvalidState(`Version ${versionId} is ${version.status}, not a draft`);

    const authors = new Set(await procedureMgt.getSectionAuthors(versionId));
    // BR2: pick the two least loaded reviewers who didn't write any changed section.
    const eligible = (await personMgt.getPeopleWithOrgRole("Reviewer")).filter((id) => !authors.has(id));
    const load = new Map<string, number>();
    for (const id of eligible) load.set(id, (await procedureMgt.getVersionsAwaitingReview(id)).length);
    const chosen = [...eligible]
      .sort((a, b) => load.get(a)! - load.get(b)! || a.localeCompare(b))
      .slice(0, REQUIRED_REVIEWS)
      .sort();
    if (chosen.length < REQUIRED_REVIEWS) {
      throw new RuleViolation("BR2", `Only ${chosen.length} reviewer(s) did not write a changed section, ${REQUIRED_REVIEWS} are needed`);
    }

    const now = nowOf(this.#d.clock);
    await procedureMgt.setRequiredReviewers(versionId, chosen);
    await procedureMgt.setVersionStatus(versionId, "InReview", now);
    await this.#d.auditLog.append(authorId, "submitForReview", versionId, now);
    return chosen;
  }

  async getReviewQueue(reviewerId: string): Promise<VersionList> {
    await this.#requireRole(reviewerId, "Reviewer");
    return this.#d.procedureMgt.getVersionsAwaitingReview(reviewerId);
  }

  async recordReview(reviewerId: string, versionId: string, contentHash: string, decision: "Approve" | "Reject", comment: string) {
    await this.#requireRole(reviewerId, "Reviewer");
    const { procedureMgt } = this.#d;
    const version = await procedureMgt.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (version.status !== "InReview") throw new InvalidState(`Version ${versionId} is ${version.status}, not in review`);
    // BR3: the reviewer has to have seen this exact content, checked by hash.
    if (contentHash !== version.contentHash) {
      throw new RuleViolation("BR3", "This review is of a different copy than the version under review");
    }
    if ((await procedureMgt.getSectionAuthors(versionId)).includes(reviewerId)) {
      throw new RuleViolation("BR2", "A reviewer may not have authored a changed section");
    }

    const now = nowOf(this.#d.clock);
    const reviewId = await procedureMgt.addReview(versionId, reviewerId, decision, contentHash, comment, now);

    const required = await procedureMgt.getRequiredReviewers(versionId);
    const approvals = new Set(
      (await procedureMgt.getReviews(versionId))
        .filter((r) => r.decision === "Approve" && r.contentHash === version.contentHash)
        .map((r) => r.reviewerId),
    );
    let versionStatus: VersionStatus = version.status;
    if (required.length > 0 && required.every((id) => approvals.has(id))) {
      await procedureMgt.setVersionStatus(versionId, "Approved", now);
      versionStatus = "Approved";
    }
    await this.#d.auditLog.append(reviewerId, "recordReview", versionId, now);
    return { reviewId, versionStatus };
  }

  async publishVersion(stewardId: string, versionId: string): Promise<PublicationReceipt> {
    await this.#requireRole(stewardId, "KnowledgeSteward");
    const { procedureMgt } = this.#d;
    const version = await procedureMgt.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (version.status !== "Approved") {
      throw new RuleViolation("BR3", `Version ${versionId} is ${version.status}; only an approved version can be published`);
    }

    const now = nowOf(this.#d.clock);
    // Publishing retires the old in-force version for the same scope (BR4).
    const previous = await procedureMgt.getVersionInForce(version.procedureId, version.scopeInstallationId, now);
    if (previous && previous.scopeInstallationId === version.scopeInstallationId) {
      await procedureMgt.setVersionStatus(previous.versionId, "Superseded", now);
    }
    await procedureMgt.setVersionStatus(versionId, "InForce", now);
    await this.#d.auditLog.append(stewardId, "publishVersion", versionId, now);
    return { versionId, status: "InForce", inForceFrom: now };
  }

  async createVariant(leadId: string, baseVersionId: string, installationId: string, sectionChanges: SectionEdit[] = []) {
    await this.#requireRole(leadId, "RegionalLead");
    const { procedureMgt } = this.#d;
    const base = await procedureMgt.getVersion(baseVersionId);
    if (!base) throw new NotFound("Version", baseVersionId);
    if (base.status !== "InForce") throw new InvalidState(`Version ${baseVersionId} is ${base.status}; a variant adapts an in-force version`);

    if (!(await this.#d.projectMgt.installationExists(installationId))) throw new NotFound("Installation", installationId);

    const now = nowOf(this.#d.clock);
    const versionId = await procedureMgt.addVersion(
      base.procedureId,
      sectionChanges.map((c) => ({ ...c, authorId: leadId })),
      baseVersionId,
      installationId,
    );
    await this.#d.auditLog.append(leadId, "createVariant", versionId, now);
    return versionId;
  }

  async withdrawContribution(stewardId: string, organisationId: string, sectionIds: string[]) {
    await this.#requireRole(stewardId, "KnowledgeSteward");
    const now = nowOf(this.#d.clock);
    await this.#d.procedureMgt.withdrawSections(organisationId, sectionIds, now);
    await this.#d.auditLog.append(stewardId, "withdrawContribution", organisationId, now);
  }
}
