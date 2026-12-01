/** Fluent message files are bundled as their source text (next.config.ts, vitest.config.mts). */
declare module "*.ftl" {
  const source: string;
  export default source;
}
