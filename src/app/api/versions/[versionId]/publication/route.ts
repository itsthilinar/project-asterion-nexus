import { endpoint, ok } from "@/server/http/handler.ts";

// CW1 operation: IPublishVersion.publishVersion
export const POST = endpoint<{ versionId: string }>(async ({ app, actor, params }) =>
  ok(await app.procedureControl.publishVersion(actor, params.versionId)),
);
