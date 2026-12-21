import { CorporateDirectory } from "./components/external/corporate-directory/component.ts";
import type { IDirectory } from "./components/external/corporate-directory/interface.ts";
import { createBusinessComponents, ensureCollections } from "./components/business/index.ts";
import { Allocation } from "./components/system/allocation/component.ts";
import { FieldEvidence } from "./components/system/field-evidence/component.ts";
import { ProcedureControl } from "./components/system/procedure-control/component.ts";
import { getDb, type Db } from "./db/connection.ts";
import { DemoControl } from "./demo/index.ts";
import type { Clock } from "./lib/clock.ts";

export interface AppOptions {
  clock?: Clock;
  directory?: IDirectory & { available?: boolean };
  demoControls?: boolean;
}

// Wiring follows CW1 Figure 8: system components only ever see business interfaces, never the Mongoose models.
export function createApp(db: Db, options: AppOptions = {}) {
  const clock = options.clock ?? (() => new Date());
  const demo = new DemoControl(db);
  const directory =
    options.directory ?? new CorporateDirectory(undefined, options.demoControls ? () => demo.directoryAvailable() : undefined);
  const { procedureMgt, personMgt, projectMgt, auditLog } = createBusinessComponents(db);

  return {
    db,
    clock,
    directory,
    demo: options.demoControls ? demo : null,
    prepare: demo,
    personMgt,
    projectMgt,
    procedureControl: new ProcedureControl({ procedureMgt, personMgt, projectMgt, directory, auditLog, clock }),
    allocation: new Allocation({ personMgt, projectMgt, directory, auditLog, clock }),
    fieldEvidence: new FieldEvidence({ projectMgt, procedureMgt, personMgt, directory, auditLog, clock }),
  };
}

export type App = ReturnType<typeof createApp>;

const globalForApp = globalThis as unknown as { nexusApp?: Promise<App> | App };

export function provideApp(app: App | undefined) {
  globalForApp.nexusApp = app;
}

export function getApp(): Promise<App> | App {
  if (!globalForApp.nexusApp) {
    globalForApp.nexusApp = (async () => {
      const db = await getDb();
      const app = createApp(db, { demoControls: process.env.DEMO_RESET_ENABLED === "true" });
      // Make sure the unique indexes exist (BR4 and BR10 rely on them), then seed if the database is empty.
      await ensureCollections(db);
      await app.prepare.seedIfEmpty();
      return app;
    })().catch((error) => {
      globalForApp.nexusApp = undefined;
      throw error;
    });
  }
  return globalForApp.nexusApp;
}
