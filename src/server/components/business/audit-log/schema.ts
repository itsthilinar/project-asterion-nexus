import { Schema, type Connection } from "mongoose";
import { modelOf } from "../../../db/connection.ts";
import { forbidWrites } from "../../../lib/docs.ts";
import { RuleViolation } from "../../../lib/errors.ts";

export interface AuditEventDoc {
  _id: string;
  actorId: string;
  action: string;
  subjectId: string;
  at: string;
}

export function auditLogModels(connection: Connection) {
  return {
    AuditEvent: modelOf<AuditEventDoc>(connection, "AuditEvent", () => {
      const schema = new Schema<AuditEventDoc>(
        {
          _id: { type: String, required: true },
          actorId: { type: String, required: true },
          action: { type: String, required: true },
          subjectId: { type: String, required: true },
          at: { type: String, required: true },
        },
        { collection: "audit_events", versionKey: false },
      );
      schema.index({ subjectId: 1, at: 1 });
      // Audit events can be added but never changed or deleted.
      forbidWrites(schema, () => new RuleViolation("AUDIT", "audit history is permanent"));
      return schema;
    }),
  };
}
