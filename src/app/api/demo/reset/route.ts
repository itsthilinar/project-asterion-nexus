import { endpoint, ok } from "@/server/http/handler.ts";
import { notFound } from "@/server/http/not-found.ts";

export const POST = endpoint(
  async ({ app }) => {
    if (!app.demo) return notFound("POST", "/api/demo/reset");
    await app.demo.reset(app.clock());
    if ("available" in app.directory) app.directory.available = true;
    return ok({ enabled: true, directoryAvailable: true, resetAt: app.clock().toISOString() });
  },
  { demoOnly: true },
);
