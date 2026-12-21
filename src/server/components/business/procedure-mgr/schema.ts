import { Schema, type ClientSession, type Connection, type Query } from "mongoose";
import { REVIEW_DECISIONS, VERSION_STATUSES, type ReviewDecision, type VersionStatus } from "@/shared";
import { modelOf } from "../../../db/connection.ts";
import { DELETE_HOOKS, WRITE_HOOKS, nullable } from "../../../lib/docs.ts";
import { RuleViolation } from "../../../lib/errors.ts";

export const LOCKED_STATUSES: VersionStatus[] = ["Approved", "InForce", "Superseded"];
const BR1 = "an approved version is never edited";
const PROTECTED_FIELDS = ["procedureId", "versionNo", "contentHash", "baseVersionId", "scopeInstallationId"];

export interface ProcedureDoc {
  _id: string;
  title: string;
  discipline: string;
}

export interface SectionDoc {
  _id: string;
  procedureId: string;
  heading: string;
  ownerOrgId: string;
  withdrawn: boolean;
  withdrawnAt: string | null;
  reuseAllowed: boolean;
}

export interface VersionDoc {
  _id: string;
  procedureId: string;
  versionNo: number;
  status: VersionStatus;
  contentHash: string;
  approvedAt: string | null;
  inForceFrom: string | null;
  supersededAt: string | null;
  baseVersionId: string | null;
  scopeInstallationId: string | null;
  scopeKey: string;
}

export interface RevisionDoc {
  versionId: string;
  sectionId: string;
  authorId: string;
  text: string;
}

export interface RequiredReviewerDoc {
  versionId: string;
  reviewerId: string;
}

export interface ReviewDoc {
  _id: string;
  versionId: string;
  reviewerId: string;
  decision: ReviewDecision;
  contentHash: string;
  reviewedAt: string;
  comment: string;
}

const touched = (update: unknown): string[] => {
  const flat: string[] = [];
  const visit = (value: unknown) => {
    if (value && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) {
        flat.push(key.replace(/^\$/, ""));
        visit(inner);
      }
    }
  };
  visit(update);
  return flat;
};

export function procedureMgrModels(connection: Connection) {
  const Version = modelOf<VersionDoc>(connection, "ProcedureVersion", () => {
    const schema = new Schema<VersionDoc>(
      {
        _id: { type: String, required: true },
        procedureId: { type: String, required: true },
        versionNo: { type: Number, required: true, min: 1 },
        status: { type: String, enum: VERSION_STATUSES, required: true },
        contentHash: { type: String, required: true },
        approvedAt: nullable(String),
        inForceFrom: nullable(String),
        supersededAt: nullable(String),
        baseVersionId: nullable(String),
        scopeInstallationId: nullable(String),
        scopeKey: { type: String, default: "" },
      },
      { collection: "procedure_versions", versionKey: false },
    );
    schema.index({ procedureId: 1, versionNo: 1 }, { unique: true });
    // BR4: one InForce version per procedure and scope (scopeKey is "" for the global one).
    schema.index(
      { procedureId: 1, scopeKey: 1 },
      { unique: true, partialFilterExpression: { status: "InForce" }, name: "br4_one_in_force_per_scope" },
    );
    schema.path("scopeInstallationId").validate(function (this: VersionDoc, value: string | null) {
      return value === null || this.baseVersionId !== null;
    }, "A variant needs a base version");

    // BR1 at the model level: any write that would edit or delete an approved version throws.
    schema.pre([...WRITE_HOOKS, ...DELETE_HOOKS], async function (this: Query<unknown, VersionDoc>) {
      const locked = await this.model.exists({ ...this.getFilter(), status: { $in: LOCKED_STATUSES } }).setOptions({ session: this.getOptions().session });
      if (!locked) return;
      const operation = (this as unknown as { op: string }).op;
      if (operation.startsWith("delete") || operation.startsWith("findOneAndDelete")) throw new RuleViolation("BR1", BR1);
      const update = this.getUpdate();
      const fields = touched(update);
      if (operation.includes("replace") || fields.some((f) => PROTECTED_FIELDS.includes(f))) throw new RuleViolation("BR1", BR1);
      const set = (update as { $set?: { status?: string } } | null)?.$set ?? (update as { status?: string } | null);
      if (set?.status === "Draft" || set?.status === "InReview") throw new RuleViolation("BR1", BR1);
    });
    return schema;
  });

  const Revision = modelOf<RevisionDoc>(connection, "SectionRevision", () => {
    const schema = new Schema<RevisionDoc>(
      {
        versionId: { type: String, required: true },
        sectionId: { type: String, required: true },
        authorId: { type: String, required: true },
        text: { type: String, required: true },
      },
      { collection: "section_revisions", versionKey: false },
    );
    schema.index({ versionId: 1, sectionId: 1 }, { unique: true });
    // Same BR1 lock for section text: no revision edits once its version is approved.
    const assertVersionOpen = async (versionId: string, session: ClientSession | null | undefined) => {
      const locked = await connection.models.ProcedureVersion!.exists({ _id: versionId, status: { $in: LOCKED_STATUSES } }).setOptions({ session });
      if (locked) throw new RuleViolation("BR1", BR1);
    };
    schema.pre("save", async function () {
      await assertVersionOpen(this.versionId, this.$session());
    });
    schema.pre([...WRITE_HOOKS, ...DELETE_HOOKS], async function (this: Query<unknown, RevisionDoc>) {
      const hits = await this.model.find(this.getFilter()).select("versionId").setOptions({ session: this.getOptions().session }).lean();
      for (const hit of hits) await assertVersionOpen(hit.versionId, this.getOptions().session);
    });
    return schema;
  });

  return {
    Procedure: modelOf<ProcedureDoc>(connection, "Procedure", () =>
      new Schema<ProcedureDoc>(
        { _id: { type: String, required: true }, title: { type: String, required: true }, discipline: { type: String, required: true } },
        { collection: "procedures", versionKey: false },
      ),
    ),
    Section: modelOf<SectionDoc>(connection, "Section", () => {
      const schema = new Schema<SectionDoc>(
        {
          _id: { type: String, required: true },
          procedureId: { type: String, required: true },
          heading: { type: String, required: true },
          ownerOrgId: { type: String, required: true },
          withdrawn: { type: Boolean, default: false },
          withdrawnAt: nullable(String),
          reuseAllowed: { type: Boolean, default: true },
        },
        { collection: "sections", versionKey: false },
      );
      schema.path("withdrawnAt").validate(function (this: SectionDoc, value: string | null) {
        return !this.withdrawn || value !== null;
      }, "A withdrawn section needs its withdrawal time");
      return schema;
    }),
    Version,
    Revision,
    RequiredReviewer: modelOf<RequiredReviewerDoc>(connection, "RequiredReviewer", () => {
      const schema = new Schema<RequiredReviewerDoc>(
        { versionId: { type: String, required: true }, reviewerId: { type: String, required: true } },
        { collection: "required_reviewers", versionKey: false },
      );
      schema.index({ versionId: 1, reviewerId: 1 }, { unique: true });
      return schema;
    }),
    Review: modelOf<ReviewDoc>(connection, "Review", () => {
      const schema = new Schema<ReviewDoc>(
        {
          _id: { type: String, required: true },
          versionId: { type: String, required: true },
          reviewerId: { type: String, required: true },
          decision: { type: String, enum: REVIEW_DECISIONS, required: true },
          contentHash: { type: String, required: true },
          reviewedAt: { type: String, required: true },
          comment: { type: String, default: "" },
        },
        { collection: "reviews", versionKey: false },
      );
      schema.index({ versionId: 1, reviewerId: 1 }, { unique: true });
      return schema;
    }),
  };
}

export type ProcedureMgrModels = ReturnType<typeof procedureMgrModels>;
