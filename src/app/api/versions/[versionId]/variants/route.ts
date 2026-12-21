import { created, endpoint } from "@/server/http/handler.ts";
import { variant } from "@/server/components/system/procedure-control/schemas.ts";

// CW1 operation: IPublishVersion.createVariant
export const POST = endpoint<{ versionId: string }>(async ({ app, actor, params, json }) => {
  const body = variant.parse(await json());
  const versionId = await app.procedureControl.createVariant(actor, params.versionId, body.installationId, body.sectionChanges);
  return created({ versionId });
});
