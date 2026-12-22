import { randomBytes, randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { ACCOUNTS, parseAccountPasswords } from "../src/server/db/accounts.ts";

const file = new URL("../.env.local", import.meta.url);
const rotate = process.argv.includes("--rotate");
const simple = process.argv.includes("--simple");
const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makePassword = () => Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join("");

const text = existsSync(file) ? readFileSync(file, "utf8") : "";
const lines = text.split("\n").filter((line, i, all) => line !== "" || i < all.length - 1);
const get = (key) => lines.find((l) => l.startsWith(`${key}=`))?.slice(key.length + 1);
const set = (key, value) => {
  const at = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (at >= 0) lines[at] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
};

if (!get("SESSION_SECRET")) set("SESSION_SECRET", randomBytes(32).toString("base64url"));

const existing = parseAccountPasswords(get("ACCOUNT_PASSWORDS"));
const simplePassword = (a) => {
  const first = a.email.split(".")[0];
  return `${first[0].toUpperCase()}${first.slice(1)}123`;
};
const passwords = Object.fromEntries(
  ACCOUNTS.map((a) => [a.nexusId, simple ? simplePassword(a) : rotate || !existing[a.nexusId] ? makePassword() : existing[a.nexusId]]),
);
set("ACCOUNT_PASSWORDS", ACCOUNTS.map((a) => `${a.nexusId}:${passwords[a.nexusId]}`).join(","));
writeFileSync(file, lines.join("\n") + "\n");

console.log(`Wrote SESSION_SECRET and ACCOUNT_PASSWORDS to .env.local (git-ignored).`);
console.log(`Copy those two values into Vercel's environment variables. Passwords are applied when the database is seeded or reset.\n`);
const width = Math.max(...ACCOUNTS.map((a) => a.email.length));
for (const a of ACCOUNTS) console.log(`${a.email.padEnd(width)}  ${passwords[a.nexusId]}  ${a.role}`);
