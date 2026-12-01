/** Small formatting helpers shared by the interface and the agent tools (wording lives in src/i18n). */

/** How urgent a due date reads: late, within `soon` days, or not yet. */
export function dueTone(daysLeft: number, soon = 7): "bad" | "warn" | "ink" {
  return daysLeft < 0 ? "bad" : daysLeft <= soon ? "warn" : "ink";
}

/** Up to two initials for an avatar: "Acme ApS" → "A", "Jane Doe" → "JD". Company suffixes are ignored. */
export function initials(name: string): string {
  return name
    .replace(/\b(ApS|GmbH|SAS|SARL|Ltd|Inc|LLC|SA|AB|AS|BV|SRL)\b\.?/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
