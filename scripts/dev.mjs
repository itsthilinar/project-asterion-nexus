import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { MongoMemoryReplSet } from "mongodb-memory-server";

try {
  process.loadEnvFile(".env.local");
} catch {}

const args = process.argv.slice(2);
let replSet;

// No MONGODB_URI? Start a local in-memory replica set, since transactions need one.
if (!process.env.MONGODB_URI) {
  mkdirSync(".data/mongo", { recursive: true });
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger", dbName: "asterion-nexus" },
    instanceOpts: [{ port: 27018, dbPath: ".data/mongo", storageEngine: "wiredTiger" }],
  });
  process.env.MONGODB_URI = replSet.getUri();
  console.log(`In-memory MongoDB replica set (data kept in .data/mongo) at ${process.env.MONGODB_URI}`);
}
process.env.DEMO_RESET_ENABLED ??= "true";

const next = spawn("npx", ["next", "dev", ...args], { stdio: "inherit", env: process.env });
const stop = async (code = 0) => {
  next.kill();
  await replSet?.stop();
  process.exit(code);
};
next.on("exit", (code) => stop(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
