import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Our type-scale tokens (globals.css), so tailwind-merge treats `text-meta` as a size, not a colour. */
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["micro", "caption", "meta", "small", "control", "body", "lead", "title"] } },
});

/** Joins class names and resolves Tailwind conflicts (the last one wins). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Whether a key press lands in a text field, where single-key shortcuts must not fire. */
export function typingIn(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}
