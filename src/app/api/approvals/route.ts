import { endpoint, ok } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

// CW1 operation: IApproveAssignment.getPendingApprovals
export const GET = endpoint(async ({ app, actor }) => ok(await app.allocation.getPendingApprovals(actor)));
