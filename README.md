# Asterion Nexus

A mobile web app for Release 1 of the Asterion Nexus component model, which covers trusted procedures and specialist allocation. It is one Next.js app with MongoDB behind it, and the React screens only reach the server through the REST API under `/api`.

## Running it

You need Node 22 to 24.

```bash
npm install
npm run accounts
npm run dev
```

The app runs on http://localhost:3000. If `MONGODB_URI` isn't set, `npm run dev` also starts a local in-memory MongoDB replica set and keeps its data in `.data/mongo`. The first time, `mongodb-memory-server` has to download a `mongod` binary for this. To use your own database, set `MONGODB_URI` in `.env.local` (see `.env.example`).

You only need to run `npm run accounts` once. It writes `SESSION_SECRET` and a random password for each account to `.env.local`, which is git-ignored, and prints the sign-in table. If you skip it, nobody can sign in at `/`. For a demo-only deployment, `npm run accounts -- --simple` sets easy passwords instead: first name plus 123, like `Dilini123`.

Passwords are only applied when the database is seeded or reset. So after `npm run accounts -- --rotate`, restart the dev server and press Reset on `/demo`, or delete `.data` before you start it again.

```bash
npm test          # Vitest against an in-memory MongoDB replica set
npm run typecheck
npm run lint
npm run build
npm start         # needs MONGODB_URI
node scripts/smoke.mjs http://localhost:3000   # all 18 operations over real HTTP
```

## Demo

The database is seeded on first start with data based on the Asterion Nexus case. Dates are relative to that day.

The client app at `/` has no demo tools in it. Those are on `/demo`, which you can open from the sign-in page: switch between people without a password, see each request and the rule ids it hit, reset the data, or take the Corporate Directory offline to see the 503 states. `/demo` and `/api/demo/*` only exist when `DEMO_RESET_ENABLED=true`. Otherwise they return 404.

| Person | Role | What to try |
|---|---|---|
| Dilini Jayawardena | Project manager, Nuwarawewa compressor inspection programme | Book Nuwan tomorrow morning (refused, Ceylon Ridge already has him) or in the afternoon (allowed). Book Lahiru for three days (refused, his certificate expires) |
| Kasun Wickramasinghe | Project manager, Ceylon Ridge turbine survey | Has Nuwan booked tomorrow morning |
| Fathima Rizwan | Client representative, Nuwarawewa | Approve Tharushi's assignment |
| Tharushi Gunasekara | Partner engineer | Works on both competing client projects |
| Jaya Silva | Specialist | Signed the disputed inspection, record R-1, using procedure version 1 under exception EX-1. Today's assignment is suspended until a certification check is done |
| Ishara Weerasinghe | Supervisor, Nuwarawewa compressor inspection programme | Granted exception EX-1 |
| Shehan Dissanayake, Arjun Sivakumar | Reviewers | Version 4 of the pressure test is waiting for Arjun's review |
| Sanduni Herath | Reviewer and author | Wrote the change in version 4, so she can't review it |
| Nirmala Abeysekera | Knowledge Steward | Publishes versions and opens the evidence report for R-1 |
| Imran Mohideen | Regional lead | Created the Nuwarawewa Terminal variant |

## REST API

Sign in with `POST /api/auth/login` (`{ email, password }`). It sets a signed, httpOnly session cookie, and the server works out who is acting from that cookie, never from the request body. Five wrong passwords lock the account for 15 minutes. The only calls that work without the cookie are login, logout, `/api/health` and the demo ones.

Errors look like `{ "error": "...", "rule": "BR7" }`, with `rule` left out when no business rule was involved.

| Status | When |
|---|---|
| 400 | Bad request body |
| 401 | Not signed in, or wrong email or password |
| 403 | This person isn't allowed to do it, for example a missing role or BR13 |
| 404 | Unknown record |
| 409 | Invalid state, or a rule that conflicts with existing data |
| 422 | Any other rule violation |
| 429 | Account locked |
| 503 | Corporate Directory unavailable |

These are the 18 system operations from CW1:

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

`GET /api/me` isn't one of the 18. The client uses it to get the signed-in person's roles, projects and assignments.

The demo has its own calls for changing things:

- `POST /api/demo/session` with `{ nexusId }` signs you in as that person without a password
- `POST /api/demo/reset` empties every collection and seeds it again from today, in one transaction
- `POST /api/demo/directory` with `{ "available": false }` takes the Corporate Directory offline. The switch is stored in MongoDB so that every serverless instance sees it

To try the API from a terminal:

```bash
curl -c jar -H "Content-Type: application/json" -d '{"email":"nirmala.abeysekera@asterion.example","password":"<from npm run accounts>"}' http://localhost:3000/api/auth/login
curl -b jar http://localhost:3000/api/inspection-records/R-1/evidence
```

## Code layout

Everything is deployed together as one app (CW1 assumption A15).

| Folder | What's in it |
|---|---|
| `src/app/(product)/` | Client app at `/`: sign-in, then a page per flow |
| `src/app/demo/` | The `/demo` pages |
| `src/app/api/` | A thin `route.ts` for each operation, plus sign-in and sign-out |
| `src/flows/` | The flows, shared by `/` and `/demo` |
| `src/components/` | UI components. `product/` and `demo/` hold what only one side uses |
| `src/api/client.ts` | Typed REST client that every data call goes through |
| `src/server/components/system/` | ProcedureControl, Allocation and FieldEvidence, the system components from CW1 Figure 8. Each has an `interface.ts`, a `component.ts` and zod `schemas.ts` for its endpoints |
| `src/server/components/business/` | ProcedureMgr, PersonMgr, ProjectMgr and AuditLog. Each owns its collections and Mongoose models (`schema.ts`) |
| `src/server/components/external/` | The simulated Corporate Directory |
| `src/server/db/` | Database connection and seed data |
| `src/server/demo/` | Demo reset and the Directory switch |
| `src/shared/` | Type model shared by server and client |
