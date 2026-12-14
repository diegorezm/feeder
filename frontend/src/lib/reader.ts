import DOMPurify from "dompurify";
import type { CSSProperties } from "react";

export interface ReaderPrefs {
  fontFamily: string;
  fontSize: number; // px
  lineHeight: number;
  maxWidth: number; // ch
}

export interface ReaderColors {
  background: string;
  foreground: string;
  muted: string;
  accent: string;
  border: string;
}

export function sanitizeArticleHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "textarea", "button"],
  });
}

export function readerHostStyle(prefs: ReaderPrefs, colors: ReaderColors): CSSProperties {
  return {
    "--r-bg": colors.background,
    "--r-fg": colors.foreground,
    "--r-muted": colors.muted,
    "--r-accent": colors.accent,
    "--r-border": colors.border,
    "--r-font": prefs.fontFamily,
    "--r-size": `${prefs.fontSize}px`,
    "--r-lh": String(prefs.lineHeight),
    "--r-width": `${prefs.maxWidth}ch`,
  } as CSSProperties;
}

/**
 * Isolated stylesheet injected into the reader's Shadow DOM.
 * Driven purely by CSS variables on :host so typography/theme changes are
 * instant without rebuilding the article DOM or losing scroll/selection.
 */
export const readerStylesheet = `
:host {
  display: block;
  padding: 48px 40px 96px;
  background: var(--r-bg);
  color: var(--r-fg);
  font-family: var(--r-font);
  font-size: var(--r-size);
  line-height: var(--r-lh);
  -webkit-font-smoothing: antialiased;
  overflow-wrap: break-word;
}
main { max-width: var(--r-width); margin: 0 auto; }
.meta { color: var(--r-muted); font-size: .8em; margin: 0; }
h1.title { font-size: 1.75em; line-height: 1.2; margin: .3em 0 .25em; color: var(--r-accent); }
.title a { color: inherit; text-decoration: none; }
.title a:hover { text-decoration: underline; }
.content { margin-top: 2em; }
a { color: var(--r-accent); }
h2, h3, h4 { line-height: 1.3; margin: 1.6em 0 .5em; }
p, ul, ol, blockquote, pre, table, figure { margin: 0 0 1em; }
img, video { max-width: 100%; height: auto; border-radius: 6px; }
blockquote { margin-left: 0; padding-left: 1em; border-left: 3px solid var(--r-accent); color: var(--r-muted); font-style: italic; }
pre { overflow-x: auto; padding: 1em; border-radius: 6px; background: color-mix(in srgb, var(--r-fg) 6%, transparent); font-size: .85em; line-height: 1.5; }
code { font-family: ui-monospace, "JetBrains Mono", monospace; font-size: .9em; }
table { border-collapse: collapse; width: 100%; font-size: .9em; }
th, td { border: 1px solid var(--r-border); padding: .4em .7em; text-align: left; }
hr { border: 0; border-top: 1px solid var(--r-border); margin: 2em 0; }
::selection { background: color-mix(in srgb, var(--r-accent) 35%, transparent); }
`;

export const fontPresets = [
  { id: "serif", label: "Serifa", value: "Georgia, 'Noto Serif', serif" },
  { id: "sans", label: "Sem serifa", value: "Inter, 'Noto Sans', system-ui, sans-serif" },
  { id: "mono", label: "Mono", value: "'JetBrains Mono', ui-monospace, monospace" },
];
