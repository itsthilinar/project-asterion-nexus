import type { DemoStatus } from "@/shared";
import { endpoint, ok } from "@/server/http/handler.ts";
import { notFound } from "@/server/http/not-found.ts";

export const dynamic = "force-dynamic";

export const GET = endpoint(
  async ({ app }) => {
    if (!app.demo) return notFound("GET", "/api/demo");
    const body: DemoStatus = { enabled: true, directoryAvailable: await app.demo.directoryAvailable() };
    return ok(body);
  },
  { demoOnly: true },
);
