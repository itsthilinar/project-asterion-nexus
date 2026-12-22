import { afterAll, inject } from "vitest";
import { CorporateDirectory } from "../src/server/components/external/corporate-directory/component.ts";
import { createBusinessComponents } from "../src/server/components/business/index.ts";
import { createApp } from "../src/server/app.ts";
import { openDb, type Db } from "../src/server/db/connection.ts";
import { DemoControl } from "../src/server/demo/index.ts";
import { seedClock } from "../src/server/db/seed.ts";
import { issueSession } from "../src/server/auth/session.ts";
import { request } from "./http.ts";

export const now = new Date("2027-01-12T10:00:00Z");
export const { at, date } = seedClock(now);

let shared: Promise<{ db: Db; demo: DemoControl }> | undefined;

async function sharedDb() {
  shared ??= (async () => {
    const db = await openDb(inject("mongoUri"), `nexus_${process.pid}_${Math.random().toString(36).slice(2, 8)}`);
    const demo = new DemoControl(db);
    await demo.prepare();
    return { db, demo };
  })();
  return shared;
}

afterAll(async () => {
  if (!shared) return;
  const { db } = await shared;
  await db.connection.dropDatabase();
  await db.close();
});

export async function seededWorld() {
  const { db, demo } = await sharedDb();
  await demo.reset(now);
  return { db, ...createBusinessComponents(db), close: async () => {} };
}

export type World = Awaited<ReturnType<typeof seededWorld>>;

export async function apiWorld(options: { directory?: CorporateDirectory } = {}) {
  const w = await seededWorld();
  const directory = options.directory ?? new CorporateDirectory();
  const clock = { current: now };
  const app = createApp(w.db, { clock: () => clock.current, directory });
  const as = (person: string) => {
    const cookie = `nexus_session=${issueSession(person)}`;
    return {
      get: (url: string) => request(app).get(url).set("Cookie", cookie),
      post: (url: string, body?: object) => request(app).post(url).set("Cookie", cookie).send(body),
      put: (url: string, body?: object) => request(app).put(url).set("Cookie", cookie).send(body),
    };
  };
  return { ...w, app, as, directory, clock };
}

export type ApiWorld = Awaited<ReturnType<typeof apiWorld>>;
