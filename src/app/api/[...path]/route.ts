import { endpoint } from "@/server/http/handler.ts";
import { notFound } from "@/server/http/not-found.ts";

// Catch-all so unknown /api paths get a JSON 404 instead of the Next.js HTML page.
const unknown = (method: string) => {
  const handler = endpoint(async ({ url }) => notFound(method, new URL(url).pathname));
  return async (req: Request) => handler(req);
};

export const GET = unknown("GET");
export const POST = unknown("POST");
export const PUT = unknown("PUT");
export const PATCH = unknown("PATCH");
export const DELETE = unknown("DELETE");
