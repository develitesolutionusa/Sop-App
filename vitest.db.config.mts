import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    pool: "vmThreads",
    include: ["tests/db/**/*.test.ts"],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
