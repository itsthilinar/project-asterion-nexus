import { clearedCookie } from "@/server/auth/session.ts";
import { endpoint } from "@/server/http/handler.ts";

export const dynamic = "force-dynamic";

export const POST = endpoint(async () => ({ status: 200, body: { signedOut: true }, cookies: [clearedCookie()] }), { authenticate: false });
