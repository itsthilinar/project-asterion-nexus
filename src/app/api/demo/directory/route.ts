import { z } from "zod";
import { endpoint, ok } from "@/server/http/handler.ts";
import { notFound } from "@/server/http/not-found.ts";

export const POST = endpoint(
  async ({ app, json }) => {
    if (!app.demo) return notFound("POST", "/api/demo/directory");
    const { available } = z.object({ available: z.boolean() }).strict().parse(await json());
    await app.demo.setDirectoryAvailable(available);
    if ("available" in app.directory) app.directory.available = available;
    return ok({ enabled: true, directoryAvailable: available });
  },
  { demoOnly: true },
);
