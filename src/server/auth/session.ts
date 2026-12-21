import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "nexus_session";
export const SESSION_HOURS = 8;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 16) return value;
  // Dev and tests fall back to a fixed secret; in production a missing one is an error.
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set to at least 16 characters");
  return "development-only-session-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

// Token is nexusId.expiry.signature. The HMAC means nobody can forge it or bump the expiry.
export function issueSession(nexusId: string, now = Date.now()) {
  const payload = `${nexusId}.${now + SESSION_HOURS * 3_600_000}`;
  return `${payload}.${sign(payload)}`;
}

export function readSession(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const at = token.lastIndexOf(".");
  if (at < 0) return null;
  const payload = token.slice(0, at);
  const given = Buffer.from(token.slice(at + 1));
  const wanted = Buffer.from(sign(payload));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
  const split = payload.lastIndexOf(".");
  const expires = Number(payload.slice(split + 1));
  if (!Number.isFinite(expires) || expires < now) return null;
  return payload.slice(0, split) || null;
}

export function cookieFrom(req: Request, name = SESSION_COOKIE) {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}${secure}`;
}

export const clearedCookie = () => {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
};
