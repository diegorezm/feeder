import { useEffect, useEffectEvent, useRef } from "react";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";

export type Handlers = Partial<Record<string, () => void>>;

const SEQUENCE_TIMEOUT_MS = 700;
const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta"]);

/** Normalizes a KeyboardEvent to the keybinds.yaml format, e.g. "ctrl+shift+j". */
export function eventToKey(e: KeyboardEvent): string {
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
 * Global keybinds driven by keybinds.yaml. Supports single keys ("j", "ctrl+b")
 * and 2-key sequences ("g g", "g a").
 *
 * Runs in the capture phase and stops matched events so app keybinds win over
 * React Aria's typeahead (which would otherwise eat "j", "k", "s"...).
 */
export function useKeybinds(keybinds: Keybinds | null | undefined, handlers: Handlers) {
  const pendingRef = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | null>(null);

  const clearPending = () => {
    if (!pendingRef.current) return;
    clearTimeout(pendingRef.current.timer);
    pendingRef.current = null;
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!keybinds || MODIFIER_KEYS.has(e.key)) return;
    const pressed = eventToKey(e);
    if (shouldIgnore(e, pressed)) {
      clearPending();
      return;
    }

    const findHandler = (combo: string) => {
      for (const [action, keys] of Object.entries(keybinds)) {
        const handler = handlers[action];
        if (handler && keys?.includes(combo)) return handler;
      }
      return undefined;
    };

    const prefix = pendingRef.current?.key;
    if (prefix) {
      clearPending();
      const seqHandler = findHandler(`${prefix} ${pressed}`);
      if (seqHandler) {
        e.preventDefault();
        e.stopPropagation();
        seqHandler();
        return;
      }
    }

    const singleHandler = findHandler(pressed);
    const startsSequence =
      !singleHandler &&
      Object.entries(keybinds).some(
        ([action, keys]) => handlers[action] && keys?.some((k) => k.startsWith(`${pressed} `)),
      );

    if (startsSequence) {
      e.preventDefault();
      e.stopPropagation();
      pendingRef.current = {
        key: pressed,
        timer: setTimeout(clearPending, SEQUENCE_TIMEOUT_MS),
      };
      return;
    }

    if (singleHandler) {
      e.preventDefault();
      e.stopPropagation();
      singleHandler();
    }
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener, { capture: true });
    return () => {
      window.removeEventListener("keydown", listener, { capture: true });
      clearPending();
    };
  }, []);
}
