import { endpoint } from "@/server/http/handler.ts";
import { id } from "@/server/http/schemas.ts";
import { submission } from "@/server/components/system/field-evidence/schemas.ts";

// CW1 operation: IRecordInspection.submitInspectionRecord
export const PUT = endpoint<{ id: string }>(async ({ app, actor, params, json }) => {
  const b = submission.parse(await json());
  const receipt = await app.fieldEvidence.submitInspectionRecord(
    actor,
    id.parse(params.id),
    b.assignmentId,
    b.versionId,
    b.exceptionId,
    b.startedAt,
    b.observations,
    b.signature,
    b.previousRevisionId,
  );
  return { status: receipt.created ? 201 : 200, body: receipt };
});
