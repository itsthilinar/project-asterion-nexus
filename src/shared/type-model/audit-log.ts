import type { DateTime } from "../enums.ts";

export interface AuditEvent {
  eventId: string;
  actorId: string;
  action: string;
  subjectId: string;
  at: DateTime;
}
