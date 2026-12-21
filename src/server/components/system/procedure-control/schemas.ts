import { REVIEW_DECISIONS } from "@/shared";
import { z } from "zod";
import { id, text } from "../../../http/schemas.ts";

export const sectionEdits = z.array(z.object({ sectionId: id, text }).strict()).max(50);

export const draft = z.object({ sectionChanges: sectionEdits.min(1) }).strict();
export const review = z
  .object({
    contentHash: z.string().trim().min(1),
    decision: z.enum(REVIEW_DECISIONS),
    comment: z.string().trim().max(2_000).default(""),
  })
  .strict();
export const variant = z.object({ installationId: id, sectionChanges: sectionEdits.optional() }).strict();
export const withdrawal = z.object({ sectionIds: z.array(id).min(1).max(100) }).strict();
export const search = z.object({ q: z.string().trim().max(200).default("") });
