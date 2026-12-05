import { defineConfig } from "vitest/config";

// Unit tests for the pure helpers. They run in Node: nothing here needs a DOM.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
