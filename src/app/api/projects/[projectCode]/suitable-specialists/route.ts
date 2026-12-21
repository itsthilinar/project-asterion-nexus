import { endpoint, ok } from "@/server/http/handler.ts";
import { timeSlot } from "@/server/http/schemas.ts";
import { search } from "@/server/components/system/allocation/schemas.ts";

export const dynamic = "force-dynamic";

// CW1 operation: IBookSpecialist.findSuitableSpecialists
export const GET = endpoint<{ projectCode: string }>(async ({ app, actor, params, query }) => {
  const q = search.parse(Object.fromEntries(query));
  const slot = timeSlot.parse({ start: q.start, end: q.end });
  return ok(await app.allocation.findSuitableSpecialists(actor, params.projectCode, q.installationId, q.skill, slot));
});
