import { created, endpoint } from "@/server/http/handler.ts";
import { replacement } from "@/server/components/system/allocation/schemas.ts";

// CW1 operation: IBookSpecialist.replaceSpecialist
export const POST = endpoint<{ id: string }>(async ({ app, actor, params, json }) => {
  const b = replacement.parse(await json());
  const assignmentId = await app.allocation.replaceSpecialist(actor, params.id, b.newNexusId);
  return created({ assignmentId, status: "Confirmed", replaces: params.id });
});
