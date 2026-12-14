import { useEffect, useEffectEvent } from "react";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";

export type Handlers = Partial<Record<string, () => void>>;

/** Normalizes a KeyboardEvent to the keybinds.yaml format, e.g. "ctrl+shift+j". */
function eventToKey(e: KeyboardEvent): string {
  const key = e.key === " " ? "space" : e.key.toLowerCase();
  const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.metaKey && "meta"];
  // Shift is implicit in printable symbols ("/", "?", "="), explicit for letters/named keys.
  if (e.shiftKey && (key.length > 1 || /[a-z]/.test(key))) mods.push("shift");
  return [...mods.filter(Boolean), key].join("+");
}

/** Places where keys must keep their native meaning. */
function shouldIgnore(e: KeyboardEvent, pressed: string) {
  const el = e.target instanceof Element ? e.target : null;
  if (!el) return false;
  if ((el as HTMLElement).isContentEditable || el.closest("input, textarea, select")) return true;
  if (el.closest("[role=dialog]")) return true;
  if ((pressed === "enter" || pressed === "space") && el.closest("button, [role=button]")) return true;
  if (pressed === "enter" && el.closest('[data-pane="sidebar"]')) return true;
  return false;
}

/**
 * Global keybinds driven by keybinds.yaml. Single keys for now; sequences ("g g") later.
 *
 * Runs in the capture phase and stops matched events so app keybinds win over
 * React Aria's typeahead (which would otherwise eat "j", "k", "s"...).
 */
export function useKeybinds(keybinds: Keybinds | null | undefined, handlers: Handlers) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!keybinds) return;
    const pressed = eventToKey(e);
    if (shouldIgnore(e, pressed)) return;
    for (const [action, keys] of Object.entries(keybinds)) {
      const handler = handlers[action];
      if (handler && keys?.includes(pressed)) {
        e.preventDefault();
        e.stopPropagation();
        handler();
        return;
      }
    }
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener, { capture: true });
    return () => window.removeEventListener("keydown", listener, { capture: true });
  }, []);
}
