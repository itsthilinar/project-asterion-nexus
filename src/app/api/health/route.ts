import type { HealthResponse } from "@/shared";
import { endpoint, ok } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

export const GET = endpoint(
  async ({ app }) => {
    const ping = await app.db.connection.db!.command({ ping: 1 });
    const body: HealthResponse = {
      status: "ok",
      service: "asterion-nexus",
      database: ping.ok === 1 ? "mongodb" : "unreachable",
    };
    return ok(body);
  },
  { authenticate: false },
);
