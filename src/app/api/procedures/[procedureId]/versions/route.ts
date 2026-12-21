import { created, endpoint } from "@/server/http/handler.ts";
import { draft } from "@/server/components/system/procedure-control/schemas.ts";

// CW1 operation: IReviseProcedure.draftRevision
export const POST = endpoint<{ procedureId: string }>(async ({ app, actor, params, json }) => {
  const body = draft.parse(await json());
  const versionId = await app.procedureControl.draftRevision(actor, params.procedureId, body.sectionChanges);
  return created({ versionId });
});
