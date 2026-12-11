import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // The default pools could not collect suites in this environment on Windows
    // (see DECISIONS.md). vmThreads runs the same tests without that problem.
    pool: "vmThreads",
    environment: "jsdom",
    setupFiles: ["./tests/unit/setup.ts"],
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    // Database tests live in tests/db and run through `npm run test:db`.
  },
});
