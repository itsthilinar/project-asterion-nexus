import { created, endpoint } from "@/server/http/handler.ts";
import { review } from "@/server/components/system/procedure-control/schemas.ts";

// CW1 operation: IReviewRevision.recordReview
export const POST = endpoint<{ versionId: string }>(async ({ app, actor, params, json }) => {
  const body = review.parse(await json());
  return created(await app.procedureControl.recordReview(actor, params.versionId, body.contentHash, body.decision, body.comment));
});
