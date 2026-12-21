import { Schema } from "mongoose";
import { allModels, ensureCollections } from "../components/business/index.ts";
import { modelOf, type Db } from "../db/connection.ts";
import { seedWorld } from "../db/seed.ts";

interface DemoStateDoc {
  _id: string;
  status: "seeding" | "done";
  at: string;
  available: boolean;
}

const STALE_SEEDING_MS = 60_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Seeding, demo reset and the fake Directory outage switch. Only the last two need DEMO_RESET_ENABLED.
export class DemoControl {
  readonly #db: Db;
  readonly #state;

  constructor(db: Db) {
    this.#db = db;
    this.#state = modelOf<DemoStateDoc>(db.connection, "DemoState", () =>
      new Schema<DemoStateDoc>(
        {
          _id: { type: String, required: true },
          status: { type: String, enum: ["seeding", "done"], default: "done" },
          at: { type: String, default: "" },
          available: { type: Boolean, default: true },
        },
        { collection: "demo_state", versionKey: false },
      ),
    );
  }

  async prepare() {
    await ensureCollections(this.#db);
    await this.#state.createCollection().catch(() => undefined);
  }

  async seedIfEmpty(now = new Date()) {
    const people = allModels(this.#db.connection).PersonMgr.Person;
    if ((await people.estimatedDocumentCount()) > 0) return false;
    try {
      // The seed doc doubles as a lock. Two cold starts at once won't both seed.
      await this.#state.create({ _id: "seed", status: "seeding", at: now.toISOString() });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      for (let waited = 0; waited < 20_000; waited += 250) {
        const state = await this.#state.findById("seed").lean();
        if (state?.status === "done") return false;
        if (state && Date.now() - Date.parse(state.at) > STALE_SEEDING_MS) break;
        await sleep(250);
      }
      // Nobody finished seeding in time (or the lock went stale), so wipe and reseed ourselves.
      await this.reset(now);
      return true;
    }
    await seedWorld(this.#db, now);
    await this.#state.updateOne({ _id: "seed" }, { $set: { status: "done" } });
    return true;
  }

  async reset(now: Date) {
    await this.#db.transaction(async (session) => {
      for (const group of Object.values(allModels(this.#db.connection))) {
        for (const model of Object.values(group)) await model.collection.deleteMany({}, { session });
      }
      await seedWorld(this.#db, now);
      await this.#state.updateOne(
        { _id: "seed" },
        { $set: { status: "done", at: now.toISOString() } },
        { upsert: true, session },
      );
      await this.#state.updateOne({ _id: "directory" }, { $set: { available: true } }, { upsert: true, session });
    });
  }

  async directoryAvailable() {
    const state = await this.#state.findById("directory").lean();
    return state?.available ?? true;
  }

  async setDirectoryAvailable(available: boolean) {
    await this.#state.updateOne({ _id: "directory" }, { $set: { available } }, { upsert: true });
  }
}
