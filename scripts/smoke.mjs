import { existsSync, readFileSync } from "node:fs";
import { ACCOUNTS, parseAccountPasswords } from "../src/server/db/accounts.ts";

// Calls all 18 operations over real HTTP against a running server, local or the Vercel URL.
const base = (process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const day = 86_400_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + "Z";
const startOfDay = Date.UTC(...new Date().toISOString().slice(0, 10).split("-").map((n, i) => (i === 1 ? n - 1 : +n)));
const at = (d, h) => iso(startOfDay + d * day + h * 3_600_000);

const envFile = new URL("../.env.local", import.meta.url);
const fromFile = existsSync(envFile) ? readFileSync(envFile, "utf8").split("\n").find((l) => l.startsWith("ACCOUNT_PASSWORDS="))?.slice(18) : undefined;
const passwords = parseAccountPasswords(process.env.ACCOUNT_PASSWORDS ?? fromFile);
const cookies = new Map();

async function signIn(person) {
  if (cookies.has(person)) return cookies.get(person);
  const account = ACCOUNTS.find((a) => a.nexusId === person);
  const password = passwords[person];
  if (!account || !password) throw new Error(`No account or password for ${person}. Run npm run accounts, or set ACCOUNT_PASSWORDS.`);
  const res = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: account.email, password }) });
  if (!res.ok) throw new Error(`Sign in as ${person} failed with ${res.status}. The database may hold older passwords: reset the demo data, then retry.`);
  const cookie = res.headers.getSetCookie()[0].split(";")[0];
  cookies.set(person, cookie);
  return cookie;
}

let failures = 0;
async function call(label, person, method, path, body, expected) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(person && { Cookie: await signIn(person) }), ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  const ok = Array.isArray(expected) ? expected.includes(res.status) : res.status === expected;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${String(res.status).padEnd(3)} ${method.padEnd(4)} ${path}  ${label}${json?.rule ? `  [${json.rule}]` : ""}${ok ? "" : `  ${JSON.stringify(json)}`}`);
  return json;
}

const reset = await fetch(base + "/api/demo/reset", { method: "POST" });
console.log(reset.ok ? "demo data reset before the run" : "demo controls are off, running against the data as it is");
if (reset.ok) cookies.clear();
await call("health", null, "GET", "/api/health", undefined, 200);
await call("session", "nx-dilini", "GET", "/api/me", undefined, 200);
await call("1 search", "nx-dilini", "GET", "/api/procedures?q=pressure", undefined, 200);
const v2 = await call("2 getVersion", "nx-dilini", "GET", "/api/versions/PT-v2", undefined, 200);
const draft = await call("3 draftRevision", "nx-amara", "POST", "/api/procedures/PROC-PT/versions", { sectionChanges: [{ sectionId: "SEC-ISO", text: "Isolate at V-101 and V-103, lock out, vent to the flare header." }] }, 201);
const submitted = await call("4 submitForReview", "nx-amara", "POST", `/api/versions/${draft.versionId}/submission`, undefined, 200);
await call("5 getReviewQueue", submitted.requiredReviewers[0], "GET", "/api/review-queue", undefined, 200);
const view = await call("   read the new version", "nx-nirmala", "GET", `/api/versions/${draft.versionId}`, undefined, 200);
for (const reviewer of submitted.requiredReviewers) {
  await call("6 recordReview", reviewer, "POST", `/api/versions/${draft.versionId}/reviews`, { contentHash: view.contentHash, decision: "Approve", comment: "Smoke test" }, 201);
}
await call("7 publishVersion", "nx-nirmala", "POST", `/api/versions/${draft.versionId}/publication`, undefined, 200);
await call("8 createVariant", "nx-imran", "POST", `/api/versions/${draft.versionId}/variants`, { installationId: "INS-NW2" }, 201);
await call("9 withdrawContribution", "nx-nirmala", "POST", "/api/organisations/ORG-PTR/withdrawals", { sectionIds: ["SEC-TEST"] }, 200);

const query = new URLSearchParams({ installationId: "INS-NW1", skill: "NDT", start: at(1, 13), end: at(1, 17) });
await call("10 findSuitableSpecialists", "nx-dilini", "GET", `/api/projects/PRJ-NW-101/suitable-specialists?${query}`, undefined, 200);
const booked = await call("11 bookSpecialist", "nx-dilini", "POST", "/api/assignments", { nexusId: "nx-nuwan", projectCode: "PRJ-NW-101", installationId: "INS-NW1", skill: "NDT", slot: { start: at(1, 13), end: at(1, 17) } }, 201);
await call("   BR7 refusal", "nx-dilini", "POST", "/api/assignments", { nexusId: "nx-nuwan", projectCode: "PRJ-NW-101", installationId: "INS-NW1", skill: "NDT", slot: { start: at(1, 9), end: at(1, 11) } }, 409);
const replaced = await call("12 replaceSpecialist", "nx-dilini", "POST", `/api/assignments/${booked.assignmentId}/replacement`, { newNexusId: "nx-jaya" }, 201);
await call("13 suspendAssignment", "nx-dilini", "POST", `/api/assignments/${replaced.assignmentId}/suspension`, { reason: "Smoke test" }, 200);
await call("14 getPendingApprovals", "nx-fathima", "GET", "/api/approvals", undefined, 200);
await call("15 recordClientDecision", "nx-fathima", "POST", "/api/assignments/A-THARUSHI-NW/client-decision", { decision: "Approve" }, 200);
const exception = await call("16 grantException", "nx-ishara", "POST", "/api/projects/PRJ-NW-101/exceptions", { versionId: "PT-v2", sectionId: "SEC-ISO", reason: "Smoke test", window: { start: at(0, 0), end: at(0, 23) } }, 201);
const sub = `SUB-SMOKE-${Date.now()}`;
const receipt = await call("17 submitInspectionRecord", "nx-jaya", "PUT", `/api/inspection-records/${sub}`, { assignmentId: "A-JAYA-2", versionId: "PT-v2", exceptionId: null, startedAt: at(0, 9), observations: "Smoke test observations", signature: "sig:fathima-rizwan" }, 201);
await call("   BR10 resend", "nx-jaya", "PUT", `/api/inspection-records/${sub}`, { assignmentId: "A-JAYA-2", versionId: "PT-v2", exceptionId: null, startedAt: at(0, 9), observations: "Smoke test observations", signature: "sig:fathima-rizwan" }, 200);
await call("18 getEvidence", "nx-nirmala", "GET", "/api/inspection-records/R-1/evidence", undefined, 200);
await call("unknown path", "nx-dilini", "GET", "/api/nope", undefined, 404);
await call("signed out", null, "GET", "/api/me", undefined, 401);
const wrong = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: ACCOUNTS[0].email, password: "wrong" }) });
console.log(`${wrong.status === 401 ? "ok  " : "FAIL"} ${wrong.status} POST /api/auth/login  wrong password`);
if (wrong.status !== 401) failures++;
void v2; void exception; void receipt;

if (reset.ok) await fetch(base + "/api/demo/reset", { method: "POST" });
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
