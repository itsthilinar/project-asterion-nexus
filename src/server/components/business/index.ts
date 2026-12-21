import type { Db } from "../../db/connection.ts";
import { AuditLog } from "./audit-log/component.ts";
import { auditLogModels } from "./audit-log/schema.ts";
import { PersonMgr } from "./person-mgr/component.ts";
import { personMgrModels } from "./person-mgr/schema.ts";
import { ProcedureMgr } from "./procedure-mgr/component.ts";
import { procedureMgrModels } from "./procedure-mgr/schema.ts";
import { ProjectMgr } from "./project-mgr/component.ts";
import { projectMgrModels } from "./project-mgr/schema.ts";

export function allModels(connection: Db["connection"]) {
  return {
    ProcedureMgr: procedureMgrModels(connection),
    PersonMgr: personMgrModels(connection),
    ProjectMgr: projectMgrModels(connection),
    AuditLog: auditLogModels(connection),
  };
}

export async function ensureCollections(db: Db) {
  for (const group of Object.values(allModels(db.connection))) {
    for (const model of Object.values(group)) {
      await model.createCollection().catch((e: { codeName?: string }) => {
        if (e?.codeName !== "NamespaceExists") throw e;
      });
      await model.syncIndexes();
    }
  }
}

// The four CW1 business components. Each one owns its own collections and nothing else.
export function createBusinessComponents(db: Db) {
  const models = allModels(db.connection);
  return {
    procedureMgt: new ProcedureMgr(models.ProcedureMgr, db),
    personMgt: new PersonMgr(models.PersonMgr, db),
    projectMgt: new ProjectMgr(models.ProjectMgr),
    auditLog: new AuditLog(models.AuditLog),
  };
}
