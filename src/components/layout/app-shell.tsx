"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useAssistant } from "@/components/assistant/assistant";
import { MainFrame } from "./main-frame";

/**
 * The app's bento: sidebar | page card | Tally. Below lg the document scrolls under the mobile
 * header and Tally overlays. From lg it is a viewport-high grid whose tiles share the tokens in
 * globals.css (--shell-gap, --sidebar-w, --assistant-w, frameClass); from `dock:` an open Tally
 * takes the last column and the page card narrows with it.
 */

/**
 * Tally's panel (and its Markdown and blocks) isn't in every page's bundle: it loads once the
 * browser is idle, so it is there by the time someone opens it.
 */
let panelModule: Promise<ComponentType> | undefined;
const loadPanel = () => (panelModule ??= import("@/components/assistant/panel").then((m) => m.Panel));

export function AppShell({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  const { open } = useAssistant();
  const [Panel, setPanel] = useState<ComponentType | null>(null);

  useEffect(() => {
    // Opened before the idle load finished: fetch it now.
    if (open) void loadPanel().then((p) => setPanel(() => p));
    else if (!Panel) {
      const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 1500));
      idle(() => void loadPanel());
    }
  }, [open, Panel]);

  // The column opens with the panel, never before it: space and panel move as one motion. The
  // panel mounts on first open (its saved conversation would otherwise differ from the server
  // render), then stays so it can slide out.
  const shown = open && Panel !== null;

  return (
    <div
      data-assistant={shown ? "open" : "closed"}
      className="flex min-h-dvh flex-col [--assistant-col:0px] lg:grid lg:h-dvh lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)_var(--assistant-col)] lg:grid-rows-[minmax(0,1fr)] lg:transition-[grid-template-columns] lg:duration-300 lg:ease-shell dock:data-[assistant=open]:[--assistant-col:calc(var(--assistant-w)+var(--shell-gap))]"
    >
      {sidebar}
      <MainFrame>{children}</MainFrame>
      {Panel && <Panel />}
    </div>
  );
}
