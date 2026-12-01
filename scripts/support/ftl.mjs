// `tsx --import ./scripts/support/ftl.mjs …`: Fluent message files load as their source text,
// as in the Next.js build (next.config.ts) and the tests (vitest.config.mts).
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".ftl")) return next(url, context);
    return { format: "module", shortCircuit: true, source: `export default ${JSON.stringify(readFileSync(new URL(url), "utf8"))};` };
  },
});
