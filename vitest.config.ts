import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { ACCOUNTS } from "./src/server/db/accounts.ts";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    env: {
      SESSION_SECRET: "test-session-secret-0123456789",
      ACCOUNT_PASSWORDS: ACCOUNTS.map((a) => `${a.nexusId}:test-${a.nexusId}`).join(","),
    },
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
