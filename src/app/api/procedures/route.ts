import { endpoint, ok } from "@/server/http/handler.ts";
import { search } from "@/server/components/system/procedure-control/schemas.ts";

export const dynamic = "force-dynamic";

// CW1 operation: ISearchProcedures.search
export const GET = endpoint(async ({ app, actor, query }) => {
  const { q } = search.parse(Object.fromEntries(query));
  return ok(await app.procedureControl.search(actor, q));
});
