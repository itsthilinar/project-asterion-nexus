import { endpoint, ok } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

// CW1 operation: ISearchProcedures.getVersion
export const GET = endpoint<{ versionId: string }>(async ({ app, actor, params }) =>
  ok(await app.procedureControl.getVersion(actor, params.versionId)),
);
