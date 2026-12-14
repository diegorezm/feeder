import type { Reader } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import type { ReaderColors } from "./reader";

export type ReaderThemeId = "app" | "light" | "sepia" | "dark";

export interface ReaderThemePreset {
  id: ReaderThemeId;
  label: string;
  colors: ReaderColors | null;
}

export const readerThemePalettes: Record<Exclude<ReaderThemeId, "app">, ReaderColors> = {
  light: {
    background: "#fbfaf9",
    foreground: "#1f1c1a",
    muted: "#6b635d",
    accent: "#c4602f",
    border: "#e2ddd8",
  },
  sepia: {
    background: "#f4ecd8",
    foreground: "#3b2e22",
    muted: "#7a6855",
    accent: "#9c4e24",
    border: "#dfd3b8",
  },
  dark: {
    background: "#1d1b1a",
    foreground: "#ece7e3",
    muted: "#a39b94",
    accent: "#f0a37a",
    border: "#3a3532",
  },
};

export const readerThemePresets: ReaderThemePreset[] = [
  { id: "app", label: "Seguir app", colors: null },
  { id: "light", label: "Claro", colors: readerThemePalettes.light },
  { id: "sepia", label: "Sépia", colors: readerThemePalettes.sepia },
  { id: "dark", label: "Escuro", colors: readerThemePalettes.dark },
];

type ColorMap = Record<string, string | undefined> | null | undefined;

export function resolveReaderColors(
  themeColors: ColorMap,
  reader?: Pick<Reader, "theme" | "colors"> | null,
): ReaderColors {
  const themeId = reader?.theme || "app";
  const preset = themeId !== "app" && themeId in readerThemePalettes
    ? readerThemePalettes[themeId as Exclude<ReaderThemeId, "app">]
    : null;

  const base: ReaderColors = preset ?? {
    background: themeColors?.background ?? "#1d1b1a",
    foreground: themeColors?.foreground ?? "#ece7e3",
    muted: themeColors?.["muted-foreground"] ?? themeColors?.muted ?? "#a39b94",
    accent: themeColors?.primary ?? themeColors?.accent ?? "#f0a37a",
    border: themeColors?.border ?? "#3a3532",
  };

  const overrides = reader?.colors;
  if (!overrides) return base;

  return {
    background: overrides.background || base.background,
    foreground: overrides.foreground || base.foreground,
    muted: overrides.muted || overrides["muted-foreground"] || base.muted,
    accent: overrides.accent || overrides.primary || base.accent,
    border: overrides.border || base.border,
  };
}
