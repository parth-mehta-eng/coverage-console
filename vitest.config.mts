import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // Vitest doesn't read tsconfig.json's "paths" the way Next.js's bundler does - production
  // code under src/ (e.g. src/lib/rbac.ts) uses the "@/" alias, and a unit test importing it
  // directly needs the same alias or resolution fails outside of Next.js's own build.
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
    // Integration tests share one live Postgres database with a blanket TRUNCATE in afterEach.
    // With file parallelism on, one file's cleanup raced another file's insert mid-test - a real
    // failure hit while writing this suite (FK violation: a row TRUNCATEd out from under a
    // concurrently-running file). Same class of bug as coverage-copilot's ADR 0003 (a test
    // teardown clobbering data outside its own scope), caught here before it shipped rather than
    // after. Sequential execution is correct for a suite that intentionally shares one stateful
    // external resource across files, not a workaround for a design flaw.
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/**/*.ts"],
    },
  },
});
