import { endpoint, ok } from "@/server/http/handler.ts";
import { withdrawal } from "@/server/components/system/procedure-control/schemas.ts";

// CW1 operation: IPublishVersion.withdrawContribution
export const POST = endpoint<{ orgId: string }>(async ({ app, actor, params, json }) => {
  const body = withdrawal.parse(await json());
  await app.procedureControl.withdrawContribution(actor, params.orgId, body.sectionIds);
  return ok({ organisationId: params.orgId, withdrawn: body.sectionIds });
});
