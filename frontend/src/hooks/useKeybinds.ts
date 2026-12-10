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

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** Global keybinds driven by keybinds.yaml. Single keys for now; sequences ("g g") later. */
export function useKeybinds(keybinds: Keybinds | undefined, handlers: Handlers) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!keybinds || isTyping(e.target)) return;
    const pressed = eventToKey(e);
    for (const [action, keys] of Object.entries(keybinds)) {
      const handler = handlers[action];
      if (handler && keys?.includes(pressed)) {
        e.preventDefault();
        handler();
        return;
      }
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
