import { created, endpoint } from "@/server/http/handler.ts";
import { booking } from "@/server/components/system/allocation/schemas.ts";

// CW1 operation: IBookSpecialist.bookSpecialist
export const POST = endpoint(async ({ app, actor, json }) => {
  const b = booking.parse(await json());
  const assignmentId = await app.allocation.bookSpecialist(actor, b.nexusId, b.projectCode, b.installationId, b.skill, b.slot);
  return created({ assignmentId, status: "Confirmed" });
});
