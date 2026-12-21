import type { Schema } from "mongoose";

export const dateOf = (dateTime: string) => dateTime.slice(0, 10);
export const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const isDuplicateKey = (error: unknown) => (error as { code?: number } | null)?.code === 11000;
export const nullable = <T>(type: T) => ({ type, default: null });

export const WRITE_HOOKS = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "findOneAndReplace",
] as const;
export const DELETE_HOOKS = ["deleteOne", "deleteMany", "findOneAndDelete"] as const;

export function forbidWrites(schema: Schema, message: () => Error) {
  schema.pre([...WRITE_HOOKS, ...DELETE_HOOKS], function () {
    throw message();
  });
  schema.pre("save", function () {
    if (!this.isNew) throw message();
  });
}
