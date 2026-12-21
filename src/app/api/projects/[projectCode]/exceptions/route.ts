import { created, endpoint } from "@/server/http/handler.ts";
import { exception } from "@/server/components/system/field-evidence/schemas.ts";

// CW1 operation: IRecordInspection.grantException
export const POST = endpoint<{ projectCode: string }>(async ({ app, actor, params, json }) => {
  const b = exception.parse(await json());
  const exceptionId = await app.fieldEvidence.grantException(actor, params.projectCode, b.versionId, b.sectionId, b.reason, b.window);
  return created({ exceptionId });
});
