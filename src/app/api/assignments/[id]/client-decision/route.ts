import { endpoint, ok } from "@/server/http/handler.ts";
import { decision } from "@/server/components/system/allocation/schemas.ts";

// CW1 operation: IApproveAssignment.recordClientDecision
export const POST = endpoint<{ id: string }>(async ({ app, actor, params, json }) => {
  const b = decision.parse(await json());
  const status = await app.allocation.recordClientDecision(actor, params.id, b.decision);
  return ok({ assignmentId: params.id, status });
});
