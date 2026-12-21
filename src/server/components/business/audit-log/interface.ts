import type { AuditEvent, DateTime } from "@/shared";

export interface IAuditLog {
  append(actorId: string, action: string, subjectId: string, at: DateTime): Promise<string>;
  getHistory(subjectId: string): Promise<AuditEvent[]>;
}
