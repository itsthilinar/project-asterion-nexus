import type { ApiError } from "@/shared";
import { ZodError } from "zod";
import { BadRequest, DirectoryUnavailable, Forbidden, InvalidState, NotFound, RuleViolation, TooManyAttempts, Unauthenticated } from "../lib/errors.ts";

// Rule violations that conflict with existing state are 409, the rest 422 (role and BR13 refusals go out as 403).
const conflictRules = new Set(["BR1", "BR4", "BR5", "BR7", "BR10", "BR11"]);

export const statusForRule = (rule: string) => (conflictRules.has(rule) ? 409 : 422);

export function describeError(error: unknown): { status: number; body: ApiError } {
  if (error instanceof RuleViolation) return { status: statusForRule(error.rule), body: { error: error.message, rule: error.rule } };
  if (error instanceof Forbidden) return { status: 403, body: { error: error.message, ...(error.rule && { rule: error.rule }) } };
  if (error instanceof Unauthenticated) return { status: 401, body: { error: error.message } };
  if (error instanceof TooManyAttempts) return { status: 429, body: { error: error.message } };
  if (error instanceof NotFound) return { status: 404, body: { error: error.message } };
  if (error instanceof InvalidState) return { status: 409, body: { error: error.message } };
  if (error instanceof DirectoryUnavailable) return { status: 503, body: { error: error.message } };
  if (error instanceof BadRequest) return { status: 400, body: { error: error.message } };
  if (error instanceof ZodError) {
    const issues = error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    return { status: 400, body: { error: `Invalid request: ${issues}` } };
  }
  return { status: 500, body: { error: "Unexpected server error" } };
}
