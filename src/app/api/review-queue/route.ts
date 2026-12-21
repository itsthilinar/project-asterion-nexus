import { endpoint, ok } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

// CW1 operation: IReviewRevision.getReviewQueue
export const GET = endpoint(async ({ app, actor }) => ok(await app.procedureControl.getReviewQueue(actor)));
