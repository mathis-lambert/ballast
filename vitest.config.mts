import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    // Fluent message files are imported as text, as in the Next.js build (next.config.ts).
    { name: "ftl-as-text", transform: (code, id) => (id.endsWith(".ftl") ? `export default ${JSON.stringify(code)};` : undefined) },
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Server modules guard against client bundling; irrelevant under Node tests.
      "server-only": fileURLToPath(new URL("./tests/support/empty.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Integration suites share one throwaway database each; run files sequentially.
    fileParallelism: false,
  },
});
