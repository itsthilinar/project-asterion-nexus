import { endpoint, ok } from "@/server/http/handler.ts";

// CW1 operation: IReviseProcedure.submitForReview
export const POST = endpoint<{ versionId: string }>(async ({ app, actor, params }) => {
  const requiredReviewers = await app.procedureControl.submitForReview(actor, params.versionId);
  return ok({ versionId: params.versionId, status: "InReview", requiredReviewers });
});
