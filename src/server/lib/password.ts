import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;
const COST = 16384;
const cache = new Map<string, string>();

export function hashPassword(password: string) {
  const hit = cache.get(password);
  if (hit) return hit;
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH, { N: COST });
  const stored = `scrypt$${COST}$${salt.toString("base64")}$${hash.toString("base64")}`;
  cache.set(password, stored);
  return stored;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, cost, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !cost || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = scryptSync(password, Buffer.from(salt, "base64"), expected.length, { N: Number(cost) });
  return timingSafeEqual(actual, expected);
}

export const DUMMY_HASH = hashPassword(randomBytes(12).toString("hex"));
