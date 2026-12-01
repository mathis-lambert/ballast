/** Server log lines, prefixed with the product's slug. Never pass personal or banking data. */
import { BRAND } from "@/core/brand";

const prefix = `[${BRAND.slug}]`;

export const log = {
  info: (...args: unknown[]) => console.info(prefix, ...args),
  error: (...args: unknown[]) => console.error(prefix, ...args),
};
