import type { ProjectColor } from "@/core/time/entries";

/** Literal class names per project colour (Tailwind only sees complete names). */
export interface ProjectTone {
  /** Solid mark: dots, bars, chart segments. */
  dot: string;
  /** Soft surface (the running timer). */
  soft: string;
  /** Calendar block: soft surface, tinted text. */
  fill: string;
  ring: string;
  /** Sets --wash to the colour, for the `washClass` gradient. */
  wash: string;
}
export const PROJECT_TONE: Record<ProjectColor, ProjectTone> = {
  coral: { dot: "bg-project-coral", soft: "bg-project-coral-soft", fill: "bg-project-coral-soft hover:bg-project-coral/30 text-project-coral-ink", ring: "ring-project-coral", wash: "[--wash:var(--project-coral)]" },
  orange: { dot: "bg-project-orange", soft: "bg-project-orange-soft", fill: "bg-project-orange-soft hover:bg-project-orange/30 text-project-orange-ink", ring: "ring-project-orange", wash: "[--wash:var(--project-orange)]" },
  gold: { dot: "bg-project-gold", soft: "bg-project-gold-soft", fill: "bg-project-gold-soft hover:bg-project-gold/30 text-project-gold-ink", ring: "ring-project-gold", wash: "[--wash:var(--project-gold)]" },
  lime: { dot: "bg-project-lime", soft: "bg-project-lime-soft", fill: "bg-project-lime-soft hover:bg-project-lime/30 text-project-lime-ink", ring: "ring-project-lime", wash: "[--wash:var(--project-lime)]" },
  green: { dot: "bg-project-green", soft: "bg-project-green-soft", fill: "bg-project-green-soft hover:bg-project-green/30 text-project-green-ink", ring: "ring-project-green", wash: "[--wash:var(--project-green)]" },
  teal: { dot: "bg-project-teal", soft: "bg-project-teal-soft", fill: "bg-project-teal-soft hover:bg-project-teal/30 text-project-teal-ink", ring: "ring-project-teal", wash: "[--wash:var(--project-teal)]" },
  cyan: { dot: "bg-project-cyan", soft: "bg-project-cyan-soft", fill: "bg-project-cyan-soft hover:bg-project-cyan/30 text-project-cyan-ink", ring: "ring-project-cyan", wash: "[--wash:var(--project-cyan)]" },
  blue: { dot: "bg-project-blue", soft: "bg-project-blue-soft", fill: "bg-project-blue-soft hover:bg-project-blue/30 text-project-blue-ink", ring: "ring-project-blue", wash: "[--wash:var(--project-blue)]" },
  indigo: { dot: "bg-project-indigo", soft: "bg-project-indigo-soft", fill: "bg-project-indigo-soft hover:bg-project-indigo/30 text-project-indigo-ink", ring: "ring-project-indigo", wash: "[--wash:var(--project-indigo)]" },
  purple: { dot: "bg-project-purple", soft: "bg-project-purple-soft", fill: "bg-project-purple-soft hover:bg-project-purple/30 text-project-purple-ink", ring: "ring-project-purple", wash: "[--wash:var(--project-purple)]" },
  pink: { dot: "bg-project-pink", soft: "bg-project-pink-soft", fill: "bg-project-pink-soft hover:bg-project-pink/30 text-project-pink-ink", ring: "ring-project-pink", wash: "[--wash:var(--project-pink)]" },
  slate: { dot: "bg-project-slate", soft: "bg-project-slate-soft", fill: "bg-project-slate-soft hover:bg-project-slate/30 text-project-slate-ink", ring: "ring-project-slate", wash: "[--wash:var(--project-slate)]" },
};

/** A soft glow of the project colour from the top, fading into the surface (put it behind the content). */
export const washClass =
  "pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(130%_80%_at_50%_-10%,color-mix(in_oklab,var(--wash)_32%,transparent),transparent_75%)] transition-[background] duration-300";

export function projectTone(color: string) {
  return PROJECT_TONE[(color in PROJECT_TONE ? color : "slate") as ProjectColor];
}
