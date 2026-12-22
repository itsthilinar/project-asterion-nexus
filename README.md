# Asterion Nexus

Mobile web implementation of the Asterion Nexus Release 1 component model (trusted procedures and specialist allocation): a Next.js app whose React screens call REST route handlers (`/api`), which call plain TypeScript system and business components storing data in MongoDB through Mongoose.

## Layout

One Next.js app (App Router), one deployment (CW1 A15).

- `src/app/(product)/`: the client app at `/` (sign-in, then one page per flow). `src/app/demo/`: the demo harness at `/demo`, only when `DEMO_RESET_ENABLED=true`. `src/app/api/**/route.ts`: one thin route handler per CW1 system operation, plus sign-in and sign-out
- `src/server/components/system/`: ProcedureControl, Allocation, FieldEvidence (CW1 Figure 8 system components), each with `interface.ts`, `component.ts` and the zod `schemas.ts` for its endpoints
- `src/server/components/business/`: ProcedureMgr, PersonMgr, ProjectMgr, AuditLog, each owning its Mongoose models (`schema.ts`) and collections
- `src/server/components/external/`: the simulated Corporate Directory
- `src/server/db/`, `src/server/demo/`: connection reuse, the seed story, the guarded demo reset
- `src/shared/`: the type model shared by server and client
- `src/flows/`, `src/components/` (`product/` and `demo/` hold what only one side uses), `src/api/client.ts`: the client; every data call goes through the typed REST client. Flows are shared by `/` and `/demo`

## Run locally

Needs Node 22 to 24.

```bash
npm install
npm run dev
```

Run `npm run accounts` once. It writes `SESSION_SECRET` and a random password per account to `.env.local` (git-ignored) and prints the sign-in table. Without them nobody can sign in at `/`. `npm run accounts -- --simple` instead sets easy demo passwords of the form `Dilini123` (first name plus 123), for a demo-only deployment.

With no `MONGODB_URI` set, `npm run dev` starts a local in-memory MongoDB replica set (data kept in `.data/mongo`) and serves the app on http://localhost:3000. The first run downloads a `mongod` binary through `mongodb-memory-server`. To use your own database, set `MONGODB_URI` in `.env.local` (see `.env.example`). Passwords are applied when the database is seeded or reset: after `npm run accounts -- --rotate`, delete `.data` or press Reset on `/demo`.

```bash
npm test          # Vitest against an in-memory MongoDB replica set
npm run typecheck
npm run lint
npm run build
npm start         # needs MONGODB_URI
node scripts/smoke.mjs http://localhost:3000   # all 18 operations over real HTTP
```

## Demo data

On first start the app seeds a story built from the Asterion Nexus case, with dates relative to the day it starts. The client app at `/` has no demo tools. With `DEMO_RESET_ENABLED=true` the app also serves `/demo` (persona switcher, request trail with rule ids, Reset demo data, Directory outage switch), linked from the sign-in page ("Open the demo"). Without the flag `/demo` and `/api/demo/*` return 404. Its routes: `POST /api/demo/reset` empties every collection and replays the seed relative to now (inside one transaction), and `POST /api/demo/directory` with `{ "available": false }` simulates a Corporate Directory outage so the 503 states can be shown (the switch is stored in MongoDB, so every serverless instance sees it). Without the flag these routes behave like unknown paths. `GET /api/me` returns the acting person's roles, projects and assignments for the client; it supports the simulated identity and is not one of the 18 CW1 operations.

| Person | Role | What to try |
|---|---|---|
| Jaya Silva | Specialist | The disputed inspection (record R-1, signed, under exception EX-1, procedure version 1); today's assignment is suspended pending a certification check |
| Ishara Weerasinghe | Supervisor, Nuwarawewa compressor inspection programme | Granted exception EX-1 |
| Dilini Jayawardena | Project manager, Nuwarawewa compressor inspection programme | Book Nuwan tomorrow morning (refused, already booked by Ceylon Ridge) or in the afternoon (allowed); book Lahiru for three days (his certificate expires) |
| Kasun Wickramasinghe | Project manager, Ceylon Ridge turbine survey | Holds Nuwan's booking tomorrow morning |
| Fathima Rizwan | Client representative, Nuwarawewa | Approve Tharushi's assignment |
| Shehan Dissanayake, Arjun Sivakumar | Reviewers | Version 4 of the pressure test waits on Arjun's review |
| Sanduni Herath | Reviewer and author | Wrote the change in version 4, so she is never asked to review it |
| Nirmala Abeysekera | Knowledge Steward | Publishes versions; produces the evidence report for R-1 |
| Imran Mohideen | Regional lead | Created the Nuwarawewa Terminal variant |
| Tharushi Gunasekara | Partner engineer | Works on both competing client projects |

## REST API

Every `/api` call except `/api/health`, `POST /api/auth/login`, `POST /api/auth/logout` and the demo controls takes the acting person from a signed, httpOnly session cookie set by `POST /api/auth/login` (`{ email, password }`). Nothing the client sends can name the actor. With the demo flag on, `POST /api/demo/session { nexusId }` issues the same cookie without a password. Five wrong passwords lock an account for 15 minutes. Errors come back as `{ "error": "...", "rule": "BR7" }`: rule violations 409 or 422, missing role or BR13 403, unknown record 404, invalid state 409, bad body 400, Directory unavailable 503.

| Interface | Operation | Endpoint |
|---|---|---|
| ISearchProcedures | search | `GET /api/procedures?q=` |
| | getVersion | `GET /api/versions/:versionId` |
| IReviseProcedure | draftRevision | `POST /api/procedures/:procedureId/versions` |
| | submitForReview | `POST /api/versions/:versionId/submission` |
| IReviewRevision | getReviewQueue | `GET /api/review-queue` |
| | recordReview | `POST /api/versions/:versionId/reviews` |
| IPublishVersion | publishVersion | `POST /api/versions/:versionId/publication` |
| | createVariant | `POST /api/versions/:versionId/variants` |
| | withdrawContribution | `POST /api/organisations/:orgId/withdrawals` |
| IBookSpecialist | findSuitableSpecialists | `GET /api/projects/:projectCode/suitable-specialists?installationId=&skill=&start=&end=` |
| | bookSpecialist | `POST /api/assignments` |
| | replaceSpecialist | `POST /api/assignments/:id/replacement` |
| | suspendAssignment | `POST /api/assignments/:id/suspension` |
| IApproveAssignment | getPendingApprovals | `GET /api/approvals` |
| | recordClientDecision | `POST /api/assignments/:id/client-decision` |
| IRecordInspection | grantException | `POST /api/projects/:projectCode/exceptions` |
| | submitInspectionRecord | `PUT /api/inspection-records/:submissionId` (201 first time, 200 on a resend) |
| IProduceEvidence | getEvidence | `GET /api/inspection-records/:recordId/evidence` |

```bash
curl -c jar -H "Content-Type: application/json" -d '{"email":"nirmala.abeysekera@asterion.example","password":"<from npm run accounts>"}' http://localhost:3000/api/auth/login
curl -b jar http://localhost:3000/api/inspection-records/R-1/evidence
```
