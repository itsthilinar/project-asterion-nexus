export * from "./enums.ts";
export * from "./type-model/procedure-mgr.ts";
export * from "./type-model/person-mgr.ts";
export * from "./type-model/project-mgr.ts";
export * from "./type-model/audit-log.ts";
export * from "./data-types.ts";

export interface HealthResponse {
  status: "ok";
  service: "asterion-nexus";
  database: "mongodb" | "unreachable";
}
