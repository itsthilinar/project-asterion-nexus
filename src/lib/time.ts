import type { DateTime, TimeSlot } from "@/shared";

const DAY = 86_400_000;

export const utcMidnight = (offsetDays = 0) => {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + offsetDays * DAY;
};

export const iso = (ms: number): DateTime => new Date(ms).toISOString().slice(0, 19) + "Z";

export const at = (day: number, time: string): DateTime => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return iso(utcMidnight(day) + (h * 60 + m) * 60_000);
};

export const nowIso = () => iso(Date.now());

export const fmtDay = (value: DateTime | number) =>
  new Date(value).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const fmtDate = (value: DateTime | number) =>
  new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const fmtTime = (value: DateTime) => new Date(value).toISOString().slice(11, 16);

export const fmtStamp = (value: DateTime | null | undefined) => (value ? `${fmtDay(value)}, ${fmtTime(value)} UTC` : "None");

export const fmtSlot = (slot: TimeSlot) => {
  const sameDay = slot.start.slice(0, 10) === slot.end.slice(0, 10);
  return `${fmtDay(slot.start)}, ${fmtTime(slot.start)} to ${sameDay ? "" : fmtDay(slot.end) + " "}${fmtTime(slot.end)} UTC`;
};

export const toInputValue = (value: DateTime) => value.slice(0, 16);
export const fromInputValue = (value: string): DateTime => (value.length === 16 ? `${value}:00Z` : value);

export const dayLabel = (offset: number) =>
  `${offset === 0 ? "Today, " : offset === 1 ? "Tomorrow, " : ""}${fmtDay(utcMidnight(offset))}`;
