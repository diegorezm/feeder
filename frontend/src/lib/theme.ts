import type { CSSProperties } from "react";
import type { Reader, Theme } from "@bindings/github.com/diegorezm/feeder/internal/config/models";

/** Every key in theme.colors becomes a CSS variable (--<key>) on :root. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.colors ?? {})) {
    if (value) root.style.setProperty(`--${key}`, value);
  }
  root.style.colorScheme = theme.base === "light" ? "light" : "dark";
}

/** CSS variables for the reader pane, independent from the app theme. */
export function readerStyle(reader: Reader, fontSize = reader.fontSize): CSSProperties {
  const vars: Record<string, string> = {
    "--reader-font-family": reader.fontFamily,
    "--reader-font-size": `${fontSize}px`,
    "--reader-line-height": String(reader.lineHeight),
    "--reader-max-width": `${reader.maxWidth}ch`,
  };
  if (reader.theme !== "app") {
    for (const [key, value] of Object.entries(reader.colors ?? {})) {
      if (value) vars[`--reader-${key}`] = value;
    }
  }
  return vars as CSSProperties;
}
