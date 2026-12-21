import { endpoint, ok } from "@/server/http/handler.ts";
import { suspension } from "@/server/components/system/allocation/schemas.ts";

// CW1 operation: IBookSpecialist.suspendAssignment
export const POST = endpoint<{ id: string }>(async ({ app, actor, params, json }) => {
  const b = suspension.parse(await json());
  const status = await app.allocation.suspendAssignment(actor, params.id, b.reason);
  return ok({ assignmentId: params.id, status });
});
