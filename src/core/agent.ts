/** The in-app assistant's identity, shared by the prompt (server) and the panel (client). */
export const ASSISTANT_NAME = "Tally";

/** What a page of the app is about, from its path: lets "this invoice" mean something. */
export function pageSubject(path: string): { kind: "invoice" | "client"; id: string } | null {
  const m = /^\/(invoices|clients)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/.exec(path);
  return m ? { kind: m[1] === "invoices" ? "invoice" : "client", id: m[2]! } : null;
}

/** Tools that only read: everything else may have changed data the page shows. */
export function changesData(tool: string): boolean {
  return !/^(get_|list_)/.test(tool) && tool !== "show";
}
