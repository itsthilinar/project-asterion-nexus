import type { ApiError } from "@/shared";
import type { Reply } from "./handler.ts";

export const notFound = (method: string, path: string): Reply => ({
  status: 404,
  body: { error: `No endpoint ${method} ${path}` } satisfies ApiError,
});
