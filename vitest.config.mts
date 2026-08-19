import { defineConfig } from "vitest/config";

export default defineConfig({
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
