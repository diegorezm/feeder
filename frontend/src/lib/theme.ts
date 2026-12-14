import type { Theme } from "@bindings/github.com/diegorezm/feeder/internal/config/models";

/** Every key in theme.colors becomes a CSS variable (--<key>) on :root. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.colors ?? {})) {
    if (value) root.style.setProperty(`--${key}`, value);
  }
  root.style.colorScheme = theme.base === "light" ? "light" : "dark";
}
