import { z } from "zod";

export const dateTime = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString().slice(0, 19) + "Z");

export const timeSlot = z.object({ start: dateTime, end: dateTime }).strict();

export const id = z.string().trim().min(1).max(100);
export const text = z.string().trim().min(1).max(20_000);
