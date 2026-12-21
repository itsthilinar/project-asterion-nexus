import { Schema, type Connection } from "mongoose";
import { ASSIGNMENT_STATUSES, ORG_ROLES, type AssignmentStatus, type OrgRole } from "@/shared";
import { modelOf } from "../../../db/connection.ts";
import { nullable } from "../../../lib/docs.ts";

// Only these statuses count as booked for the BR7 overlap check.
export const BOOKED: AssignmentStatus[] = ["Confirmed", "ClientApproved"];

export interface SkillDoc {
  _id: string;
  name: string;
}

export interface PersonDoc {
  _id: string;
  name: string;
  employerOrgId: string;
  orgRoles: OrgRole[];
  sourceIds: { source: string; sourceId: string }[];
}

export interface CertificationDoc {
  _id: string;
  nexusId: string;
  skillCode: string;
  validFrom: string;
  validTo: string;
}

export interface ExperienceDoc {
  nexusId: string;
  skillCode: string;
  inspectionsCompleted: number;
}

export interface StatusChangeDoc {
  status: AssignmentStatus;
  at: string;
  reason: string | null;
}

export interface AssignmentDoc {
  _id: string;
  nexusId: string;
  projectCode: string;
  installationId: string;
  skillCode: string;
  slotStart: string;
  slotEnd: string;
  status: AssignmentStatus;
  accessIssued: boolean;
  replacesId: string | null;
  history: StatusChangeDoc[];
}

export interface AccountDoc {
  _id: string;
  email: string;
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: string | null;
}

export interface ScheduleDoc {
  _id: string;
  revision: number;
}

export function personMgrModels(connection: Connection) {
  return {
    Skill: modelOf<SkillDoc>(connection, "Skill", () =>
      new Schema<SkillDoc>({ _id: { type: String, required: true }, name: { type: String, required: true } }, { collection: "skills", versionKey: false }),
    ),
    Person: modelOf<PersonDoc>(connection, "Person", () => {
      const schema = new Schema<PersonDoc>(
        {
          _id: { type: String, required: true },
          name: { type: String, required: true },
          employerOrgId: { type: String, required: true },
          orgRoles: [{ type: String, enum: ORG_ROLES }],
          sourceIds: [{ _id: false, source: { type: String, required: true }, sourceId: { type: String, required: true } }],
        },
        { collection: "people", versionKey: false },
      );
      schema.index({ "sourceIds.source": 1, "sourceIds.sourceId": 1 }, { unique: true, sparse: true });
      schema.index({ orgRoles: 1 });
      return schema;
    }),
    Certification: modelOf<CertificationDoc>(connection, "Certification", () => {
      const schema = new Schema<CertificationDoc>(
        {
          _id: { type: String, required: true },
          nexusId: { type: String, required: true },
          skillCode: { type: String, required: true },
          validFrom: { type: String, required: true },
          validTo: { type: String, required: true },
        },
        { collection: "certifications", versionKey: false },
      );
      schema.path("validTo").validate(function (this: CertificationDoc, value: string) {
        return this.validFrom <= value;
      }, "A certification cannot end before it starts");
      schema.index({ nexusId: 1, skillCode: 1 });
      return schema;
    }),
    Experience: modelOf<ExperienceDoc>(connection, "Experience", () => {
      const schema = new Schema<ExperienceDoc>(
        {
          nexusId: { type: String, required: true },
          skillCode: { type: String, required: true },
          inspectionsCompleted: { type: Number, required: true, min: 0 },
        },
        { collection: "experience", versionKey: false },
      );
      schema.index({ nexusId: 1, skillCode: 1 }, { unique: true });
      return schema;
    }),
    Assignment: modelOf<AssignmentDoc>(connection, "Assignment", () => {
      const schema = new Schema<AssignmentDoc>(
        {
          _id: { type: String, required: true },
          nexusId: { type: String, required: true },
          projectCode: { type: String, required: true },
          installationId: { type: String, required: true },
          skillCode: { type: String, required: true },
          slotStart: { type: String, required: true },
          slotEnd: { type: String, required: true },
          status: { type: String, enum: ASSIGNMENT_STATUSES, required: true },
          accessIssued: { type: Boolean, default: false },
          replacesId: nullable(String),
          history: [
            {
              _id: false,
              status: { type: String, enum: ASSIGNMENT_STATUSES, required: true },
              at: { type: String, required: true },
              reason: nullable(String),
            },
          ],
        },
        { collection: "assignments", versionKey: false },
      );
      schema.path("slotEnd").validate(function (this: AssignmentDoc, value: string) {
        return this.slotStart < value;
      }, "A slot must end after it starts");
      schema.path("accessIssued").validate(function (this: AssignmentDoc, value: boolean) {
        return !value || this.status === "ClientApproved" || this.status === "Completed";
      }, "Site access needs a client-approved assignment");
      schema.index({ nexusId: 1, status: 1, slotStart: 1 });
      // An assignment can only be replaced once.
      schema.index({ replacesId: 1 }, { unique: true, partialFilterExpression: { replacesId: { $type: "string" } } });
      return schema;
    }),
    Account: modelOf<AccountDoc>(connection, "Account", () => {
      const schema = new Schema<AccountDoc>(
        {
          _id: { type: String, required: true },
          email: { type: String, required: true, lowercase: true, trim: true },
          passwordHash: { type: String, required: true },
          failedAttempts: { type: Number, default: 0, min: 0 },
          lockedUntil: nullable(String),
        },
        { collection: "accounts", versionKey: false },
      );
      schema.index({ email: 1 }, { unique: true });
      return schema;
    }),
    Schedule: modelOf<ScheduleDoc>(connection, "Schedule", () =>
      new Schema<ScheduleDoc>({ _id: { type: String, required: true }, revision: { type: Number, default: 0 } }, { collection: "schedules", versionKey: false }),
    ),
  };
}

export type PersonMgrModels = ReturnType<typeof personMgrModels>;
