import { endpoint, ok } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

// CW1 operation: IProduceEvidence.getEvidence
export const GET = endpoint<{ id: string }>(async ({ app, actor, params }) =>
  ok(await app.fieldEvidence.getEvidence(actor, params.id)),
);
