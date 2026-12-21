import type { AuditEvent, DateTime } from "@/shared";
import { newId } from "../../../lib/ids.ts";
import type { IAuditLog } from "./interface.ts";
import { auditLogModels } from "./schema.ts";

type Models = ReturnType<typeof auditLogModels>;

export class AuditLog implements IAuditLog {
  readonly #models: Models;

  constructor(models: Models) {
    this.#models = models;
  }

  async append(actorId: string, action: string, subjectId: string, at: DateTime) {
    const eventId = newId("E");
    await this.#models.AuditEvent.create({ _id: eventId, actorId, action, subjectId, at });
    return eventId;
  }

  async getHistory(subjectId: string): Promise<AuditEvent[]> {
    const events = await this.#models.AuditEvent.find({ subjectId }).sort({ at: 1, _id: 1 }).lean();
    return events.map((e) => ({ eventId: e._id, actorId: e.actorId, action: e.action, subjectId: e.subjectId, at: e.at }));
  }
}
