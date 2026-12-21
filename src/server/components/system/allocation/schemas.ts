import { CLIENT_DECISIONS } from "@/shared";
import { z } from "zod";
import { id, text, timeSlot } from "../../../http/schemas.ts";

export const search = z.object({ installationId: id, skill: id, start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }) });
export const booking = z.object({ nexusId: id, projectCode: id, installationId: id, skill: id, slot: timeSlot }).strict();
export const replacement = z.object({ newNexusId: id }).strict();
export const suspension = z.object({ reason: text }).strict();
export const decision = z.object({ decision: z.enum(CLIENT_DECISIONS) }).strict();
