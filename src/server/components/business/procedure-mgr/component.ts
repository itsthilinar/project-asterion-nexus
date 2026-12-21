import type { ClientSession } from "mongoose";
import type { DateTime, ProcedureVersion, Review, ReviewDecision, VersionStatus, VersionSummary } from "@/shared";
import type { Store } from "../../../db/connection.ts";
import { cmp, escapeRegex, isDuplicateKey } from "../../../lib/docs.ts";
import { InvalidState, NotFound, RuleViolation } from "../../../lib/errors.ts";
import { newId } from "../../../lib/ids.ts";
import { contentHash } from "./content-hash.ts";
import type { IProcedureMgt, SectionChange, VersionContent, VersionSection } from "./interface.ts";
import { LOCKED_STATUSES, type ProcedureMgrModels, type ReviewDoc, type VersionDoc } from "./schema.ts";

const toVersion = (d: VersionDoc): ProcedureVersion => ({
  versionId: d._id,
  procedureId: d.procedureId,
  versionNo: d.versionNo,
  status: d.status,
  contentHash: d.contentHash,
  approvedAt: d.approvedAt ?? null,
  inForceFrom: d.inForceFrom ?? null,
  supersededAt: d.supersededAt ?? null,
  baseVersionId: d.baseVersionId ?? null,
  scopeInstallationId: d.scopeInstallationId ?? null,
});

const toReview = (d: ReviewDoc): Review => ({
  reviewId: d._id,
  versionId: d.versionId,
  reviewerId: d.reviewerId,
  decision: d.decision,
  contentHash: d.contentHash,
  reviewedAt: d.reviewedAt,
  comment: d.comment ?? "",
});

// The only status moves a version can make. Nothing ever goes back to Draft (BR1).
const nextStatus: Partial<Record<VersionStatus, VersionStatus[]>> = {
  Draft: ["InReview"],
  InReview: ["Approved"],
  Approved: ["InForce"],
  InForce: ["Superseded"],
};

const scopeKeyOf = (installationId: string | null) => installationId ?? "";

export class ProcedureMgr implements IProcedureMgt {
  readonly #m: ProcedureMgrModels;
  readonly #store: Store;

  constructor(models: ProcedureMgrModels, store: Store) {
    this.#m = models;
    this.#store = store;
  }

  async getVersion(versionId: string) {
    const doc = await this.#m.Version.findById(versionId).lean();
    return doc ? toVersion(doc) : null;
  }

  async getVersionContent(versionId: string): Promise<VersionContent | null> {
    const version = await this.getVersion(versionId);
    if (!version) return null;
    const procedure = await this.#m.Procedure.findById(version.procedureId).lean();
    const revisions = await this.#m.Revision.find({ versionId }).lean();
    const sections = await this.#m.Section.find({ _id: { $in: revisions.map((r) => r.sectionId) } }).lean();
    const byId = new Map(sections.map((s) => [s._id, s]));
    return {
      version,
      procedureTitle: procedure!.title,
      sections: revisions
        .map((r): VersionSection => {
          const s = byId.get(r.sectionId)!;
          return {
            versionId,
            sectionId: r.sectionId,
            authorId: r.authorId,
            text: r.text,
            heading: s.heading,
            ownerOrgId: s.ownerOrgId,
            withdrawn: s.withdrawn,
            reuseAllowed: s.reuseAllowed,
          };
        })
        .sort((a, b) => cmp(a.sectionId, b.sectionId)),
    };
  }

  // A site variant wins over the global version when both are in force for that installation.
  async getVersionInForce(procedureId: string, installationId: string | null, at: DateTime) {
    const candidates = await this.#m.Version
      .find({
        procedureId,
        inForceFrom: { $ne: null, $lte: at },
        $or: [{ supersededAt: null }, { supersededAt: { $gt: at } }],
        scopeInstallationId: installationId ? { $in: [null, installationId] } : null,
      })
      .lean();
    candidates.sort((a, b) => {
      const scoped = Number(a.scopeInstallationId === null) - Number(b.scopeInstallationId === null);
      return scoped || cmp(b.inForceFrom ?? "", a.inForceFrom ?? "");
    });
    return candidates[0] ? toVersion(candidates[0]) : null;
  }

  // Only sections whose text changed from the base count as authored, which is what BR2 checks against.
  async getSectionAuthors(versionId: string) {
    const version = await this.#m.Version.findById(versionId).lean();
    if (!version) return [];
    const revisions = await this.#m.Revision.find({ versionId }).lean();
    const base = version.baseVersionId ? await this.#m.Revision.find({ versionId: version.baseVersionId }).lean() : [];
    const baseText = new Map(base.map((r) => [r.sectionId, r.text]));
    const changed = revisions.filter((r) => baseText.get(r.sectionId) !== r.text);
    return [...new Set(changed.map((r) => r.authorId))].sort(cmp);
  }

  async addVersion(
    procedureId: string,
    sectionChanges: SectionChange[],
    baseVersionId: string | null,
    scopeInstallationId: string | null,
  ) {
    if (!(await this.#m.Procedure.exists({ _id: procedureId }))) throw new NotFound("Procedure", procedureId);
    if (sectionChanges.length === 0 && !baseVersionId) throw new InvalidState("A new version needs at least one section");
    if (scopeInstallationId && !baseVersionId) throw new RuleViolation("BR4", "A variant needs a base version");

    const content = new Map<string, SectionChange>();
    if (baseVersionId) {
      const base = await this.getVersionContent(baseVersionId);
      if (!base || base.version.procedureId !== procedureId) throw new NotFound("Base version", baseVersionId);
      for (const s of base.sections) if (!s.withdrawn) content.set(s.sectionId, s);
    }

    for (const change of sectionChanges) {
      const section = await this.#m.Section.findById(change.sectionId).lean();
      if (!section) throw new NotFound("Section", change.sectionId);
      if (section.withdrawn) throw new RuleViolation("BR6", `Section ${change.sectionId} was withdrawn and cannot enter a new version`);
      if (section.procedureId !== procedureId && !section.reuseAllowed) {
        throw new RuleViolation("BR14", `Section ${change.sectionId} may not be copied into another procedure`);
      }
      content.set(change.sectionId, change);
    }

    const revisions = [...content.values()];
    const versionId = newId("V");
    for (let attempt = 0; ; attempt++) {
      try {
        await this.#store.transaction(async (session) => {
          const last = await this.#m.Version.findOne({ procedureId }, { versionNo: 1 }, { session }).sort({ versionNo: -1 }).lean();
          await this.#m.Version.create(
            [
              {
                _id: versionId,
                procedureId,
                versionNo: (last?.versionNo ?? 0) + 1,
                status: "Draft",
                contentHash: contentHash(revisions),
                baseVersionId,
                scopeInstallationId,
                scopeKey: scopeKeyOf(scopeInstallationId),
              },
            ],
            { session },
          );
          await this.#m.Revision.create(
            revisions.map((r) => ({ versionId, sectionId: r.sectionId, authorId: r.authorId, text: r.text })),
            { session, ordered: true },
          );
        });
        return versionId;
      } catch (e) {
        if (isDuplicateKey(e) && attempt < 5) continue;
        throw e;
      }
    }
  }

  async setRequiredReviewers(versionId: string, reviewerIds: string[]) {
    const version = await this.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (version.status !== "Draft") throw new InvalidState("Reviewers are assigned before review starts");
    const authors = new Set(await this.getSectionAuthors(versionId));
    const conflicted = reviewerIds.filter((id) => authors.has(id));
    if (conflicted.length) throw new RuleViolation("BR2", `${conflicted.join(", ")} authored a changed section`);
    await this.#store.transaction(async (session) => {
      await this.#m.RequiredReviewer.deleteMany({ versionId }, { session });
      if (reviewerIds.length) await this.#m.RequiredReviewer.insertMany(reviewerIds.map((reviewerId) => ({ versionId, reviewerId })), { session });
    });
  }

  async getRequiredReviewers(versionId: string, session?: ClientSession) {
    const rows = await this.#m.RequiredReviewer.find({ versionId }, null, { session }).lean();
    return rows.map((r) => r.reviewerId).sort(cmp);
  }

  async addReview(
    versionId: string,
    reviewerId: string,
    decision: ReviewDecision,
    hash: string,
    comment: string,
    at: DateTime,
  ) {
    const version = await this.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (version.status !== "InReview") throw new InvalidState(`Version ${versionId} is not in review`);
    if (!(await this.getRequiredReviewers(versionId)).includes(reviewerId)) {
      throw new InvalidState(`${reviewerId} is not a required reviewer of ${versionId}`);
    }
    if (hash !== version.contentHash) {
      throw new RuleViolation("BR3", "This review is of a different copy than the version under review");
    }
    if (await this.#m.Review.exists({ versionId, reviewerId })) throw new InvalidState(`${reviewerId} has already reviewed ${versionId}`);
    const reviewId = newId("RV");
    try {
      await this.#m.Review.create({ _id: reviewId, versionId, reviewerId, decision, contentHash: hash, reviewedAt: at, comment });
    } catch (e) {
      if (isDuplicateKey(e)) throw new InvalidState(`${reviewerId} has already reviewed ${versionId}`);
      throw e;
    }
    return reviewId;
  }

  async getReviews(versionId: string): Promise<Review[]> {
    const rows = await this.#m.Review.find({ versionId }).sort({ reviewedAt: 1 }).lean();
    return rows.map(toReview);
  }

  async setVersionStatus(versionId: string, status: VersionStatus, at: DateTime) {
    const version = await this.getVersion(versionId);
    if (!version) throw new NotFound("Version", versionId);
    if (!nextStatus[version.status]?.includes(status)) {
      throw new InvalidState(`A version cannot move from ${version.status} to ${status}`);
    }
    if (LOCKED_STATUSES.includes(version.status) && (status === "Draft" || status === "InReview")) {
      throw new RuleViolation("BR1", "an approved version is never edited");
    }

    if (status === "InReview" && (await this.getRequiredReviewers(versionId)).length === 0) {
      throw new InvalidState("Assign the required reviewers before review starts");
    }

    if (status === "Approved") {
      const required = await this.getRequiredReviewers(versionId);
      const approvals = new Set(
        (await this.getReviews(versionId))
          .filter((r) => r.decision === "Approve" && r.contentHash === version.contentHash)
          .map((r) => r.reviewerId),
      );
      const missing = required.filter((id) => !approvals.has(id));
      if (required.length === 0 || missing.length) {
        throw new RuleViolation("BR3", `Approval needs a matching approval from ${missing.join(", ") || "a required reviewer"}`);
      }
    }

    const stamp = { Approved: "approvedAt", InForce: "inForceFrom", Superseded: "supersededAt" }[status as string];
    try {
      await this.#store.transaction(async (session) => {
        // Supersede and publish in one transaction; the BR4 unique index stops a second in-force version sneaking in.
        if (status === "InForce") {
          await this.#m.Version.updateMany(
            { procedureId: version.procedureId, status: "InForce", scopeKey: scopeKeyOf(version.scopeInstallationId) },
            { $set: { status: "Superseded", supersededAt: at } },
            { session },
          );
        }
        await this.#m.Version.updateOne({ _id: versionId }, { $set: { status, ...(stamp && { [stamp]: at }) } }, { session });
      });
    } catch (e) {
      if (isDuplicateKey(e)) throw new RuleViolation("BR4", "Only one version can be in force for a procedure and scope");
      throw e;
    }
  }

  async withdrawSections(organisationId: string, sectionIds: string[], at: DateTime) {
    for (const id of sectionIds) {
      const section = await this.#m.Section.findById(id).lean();
      if (!section) throw new NotFound("Section", id);
      if (section.ownerOrgId !== organisationId) throw new InvalidState(`Section ${id} is not owned by ${organisationId}`);
    }
    await this.#m.Section.updateMany({ _id: { $in: sectionIds }, withdrawn: false }, { $set: { withdrawn: true, withdrawnAt: at } });
  }

  async #inForceAt(at: DateTime) {
    return this.#m.Version.find({ inForceFrom: { $ne: null, $lte: at }, $or: [{ supersededAt: null }, { supersededAt: { $gt: at } }] }).lean();
  }

  async #summaries(versions: VersionDoc[]): Promise<VersionSummary[]> {
    const procedures = await this.#m.Procedure.find({ _id: { $in: [...new Set(versions.map((v) => v.procedureId))] } }).lean();
    const title = new Map(procedures.map((p) => [p._id, p.title]));
    return versions.map((v) => ({
      versionId: v._id,
      procedureId: v.procedureId,
      procedureTitle: title.get(v.procedureId) ?? "",
      versionNo: v.versionNo,
      status: v.status,
      scopeInstallationId: v.scopeInstallationId ?? null,
    }));
  }

  async searchVersions(query: string, at: DateTime) {
    const like = new RegExp(escapeRegex(query.trim()), "i");
    const versions = await this.#inForceAt(at);
    const summaries = await this.#summaries(versions);
    const hits: VersionSummary[] = [];
    for (const summary of summaries) {
      if (like.test(summary.procedureTitle)) {
        hits.push(summary);
        continue;
      }
      const revisions = await this.#m.Revision.find({ versionId: summary.versionId }).lean();
      const sections = await this.#m.Section.find({ _id: { $in: revisions.map((r) => r.sectionId) }, withdrawn: false }).lean();
      const live = new Map(sections.map((s) => [s._id, s]));
      if (revisions.some((r) => live.has(r.sectionId) && (like.test(live.get(r.sectionId)!.heading) || like.test(r.text)))) hits.push(summary);
    }
    return hits.sort(
      (a, b) =>
        cmp(a.procedureTitle, b.procedureTitle) ||
        Number(a.scopeInstallationId !== null) - Number(b.scopeInstallationId !== null) ||
        cmp(a.scopeInstallationId ?? "", b.scopeInstallationId ?? ""),
    );
  }

  async getVersionsAwaitingReview(reviewerId: string) {
    const required = await this.#m.RequiredReviewer.find({ reviewerId }).lean();
    const reviewed = new Set((await this.#m.Review.find({ reviewerId }).lean()).map((r) => r.versionId));
    const versions = await this.#m.Version.find({ _id: { $in: required.map((r) => r.versionId).filter((id) => !reviewed.has(id)) }, status: "InReview" }).lean();
    const summaries = await this.#summaries(versions);
    return summaries.sort((a, b) => cmp(a.procedureTitle, b.procedureTitle) || a.versionNo - b.versionNo);
  }
}
