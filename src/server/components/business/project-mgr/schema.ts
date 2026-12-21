import { Schema, type Connection, type Query } from "mongoose";
import { ORG_KINDS, PROJECT_ROLES, type OrgKind, type ProjectRole } from "@/shared";
import { modelOf } from "../../../db/connection.ts";
import { DELETE_HOOKS, WRITE_HOOKS, nullable } from "../../../lib/docs.ts";
import { RuleViolation } from "../../../lib/errors.ts";

export interface OrganisationDoc {
  _id: string;
  name: string;
  kind: OrgKind;
}

export interface InstallationDoc {
  _id: string;
  site: string;
}

export interface ProjectDoc {
  _id: string;
  title: string;
  restricted: boolean;
  clientOrgId: string;
  installationIds: string[];
}

export interface MembershipDoc {
  projectCode: string;
  nexusId: string;
  role: ProjectRole;
  from: string;
  to: string | null;
}

export interface ExceptionDoc {
  _id: string;
  projectCode: string;
  authoriserId: string;
  versionId: string;
  sectionId: string;
  reason: string;
  validFrom: string;
  validTo: string;
}

export interface RecordDoc {
  _id: string;
  submissionId: string;
  projectCode: string;
  assignmentId: string;
  versionId: string;
  exceptionId: string | null;
  previousRevisionId: string | null;
  revisionNo: number;
  startedAt: string;
  observations: string;
  signedHash: string | null;
  signedAt: string | null;
  flagged: boolean;
  flagReason: string | null;
}

export function projectMgrModels(connection: Connection) {
  return {
    Organisation: modelOf<OrganisationDoc>(connection, "Organisation", () =>
      new Schema<OrganisationDoc>(
        { _id: { type: String, required: true }, name: { type: String, required: true }, kind: { type: String, enum: ORG_KINDS, required: true } },
        { collection: "organisations", versionKey: false },
      ),
    ),
    Installation: modelOf<InstallationDoc>(connection, "Installation", () =>
      new Schema<InstallationDoc>({ _id: { type: String, required: true }, site: { type: String, required: true } }, { collection: "installations", versionKey: false }),
    ),
    Project: modelOf<ProjectDoc>(connection, "Project", () => {
      const schema = new Schema<ProjectDoc>(
        {
          _id: { type: String, required: true },
          title: { type: String, required: true },
          restricted: { type: Boolean, default: false },
          clientOrgId: { type: String, required: true },
          installationIds: [{ type: String }],
        },
        { collection: "projects", versionKey: false },
      );
      schema.index({ clientOrgId: 1 });
      return schema;
    }),
    Membership: modelOf<MembershipDoc>(connection, "Membership", () => {
      const schema = new Schema<MembershipDoc>(
        {
          projectCode: { type: String, required: true },
          nexusId: { type: String, required: true },
          role: { type: String, enum: PROJECT_ROLES, required: true },
          from: { type: String, required: true },
          to: nullable(String),
        },
        { collection: "memberships", versionKey: false },
      );
      schema.path("to").validate(function (this: MembershipDoc, value: string | null) {
        return value === null || this.from <= value;
      }, "A membership cannot end before it starts");
      schema.index({ projectCode: 1, nexusId: 1, role: 1, from: 1 }, { unique: true });
      schema.index({ nexusId: 1 });
      return schema;
    }),
    TemporaryException: modelOf<ExceptionDoc>(connection, "TemporaryException", () => {
      const schema = new Schema<ExceptionDoc>(
        {
          _id: { type: String, required: true },
          projectCode: { type: String, required: true },
          authoriserId: { type: String, required: true },
          versionId: { type: String, required: true },
          sectionId: { type: String, required: true },
          reason: { type: String, required: true, trim: true },
          validFrom: { type: String, required: true },
          validTo: { type: String, required: true },
        },
        { collection: "temporary_exceptions", versionKey: false },
      );
      schema.path("validTo").validate(function (this: ExceptionDoc, value: string) {
        return this.validFrom < value;
      }, "An exception needs a validity window that ends after it starts");
      return schema;
    }),
    InspectionRecord: modelOf<RecordDoc>(connection, "InspectionRecord", () => {
      const schema = new Schema<RecordDoc>(
        {
          _id: { type: String, required: true },
          submissionId: { type: String, required: true },
          projectCode: { type: String, required: true },
          assignmentId: { type: String, required: true },
          versionId: { type: String, required: true },
          exceptionId: nullable(String),
          previousRevisionId: nullable(String),
          revisionNo: { type: Number, required: true, min: 1 },
          startedAt: { type: String, required: true },
          observations: { type: String, required: true },
          signedHash: nullable(String),
          signedAt: nullable(String),
          flagged: { type: Boolean, default: false },
          flagReason: nullable(String),
        },
        { collection: "inspection_records", versionKey: false },
      );
      schema.index({ submissionId: 1 }, { unique: true, name: "br10_unique_submission" });
      schema.index({ previousRevisionId: 1 }, { unique: true, partialFilterExpression: { previousRevisionId: { $type: "string" } } });
      schema.path("signedAt").validate(function (this: RecordDoc, value: string | null) {
        return (value === null) === (this.signedHash === null);
      }, "A signature needs both its hash and its time");
      schema.path("flagReason").validate(function (this: RecordDoc, value: string | null) {
        return !this.flagged || value !== null;
      }, "A flagged record needs a reason");
      schema.path("revisionNo").validate(function (this: RecordDoc, value: number) {
        return (this.previousRevisionId === null) === (value === 1);
      }, "Only a first revision has no predecessor");

      // BR11: signed records are locked, and no record is ever deleted.
      schema.pre([...WRITE_HOOKS], async function (this: Query<unknown, RecordDoc>) {
        const signed = await this.model.exists({ ...this.getFilter(), signedHash: { $ne: null } }).setOptions({ session: this.getOptions().session });
        if (signed) throw new RuleViolation("BR11", "a signed revision is locked");
      });
      schema.pre([...DELETE_HOOKS], function () {
        throw new RuleViolation("BR11", "inspection records are never deleted");
      });
      schema.pre("save", function () {
        if (!this.isNew) throw new RuleViolation("BR11", "a signed revision is locked");
      });
      return schema;
    }),
  };
}

export type ProjectMgrModels = ReturnType<typeof projectMgrModels>;
