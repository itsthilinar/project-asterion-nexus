import type { DateTime } from "@/shared";

export type Clock = () => Date;

export const toDateTime = (date: Date): DateTime => date.toISOString().slice(0, 19) + "Z";
export const nowOf = (clock: Clock): DateTime => toDateTime(clock());
