import { z } from "zod";
import { dateTime, id, text, timeSlot } from "../../../http/schemas.ts";

export const exception = z.object({ versionId: id, sectionId: id, reason: text, window: timeSlot }).strict();
export const submission = z
  .object({
    assignmentId: id,
    versionId: id,
    exceptionId: id.nullish().transform((v) => v ?? null),
    startedAt: dateTime,
    observations: text,
    signature: z.string().trim().min(1).max(20_000).nullish().transform((v) => v ?? null),
    previousRevisionId: id.nullish().transform((v) => v ?? null),
  })
  .strict();
