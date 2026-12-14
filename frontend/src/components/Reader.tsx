import { Browser } from "@wailsio/runtime";
import { Circle, CircleDot, ExternalLink, FileText, Loader2, Maximize2, Minimize2, PanelLeftOpen, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import type { FeedsState } from "@/hooks/useFeeds";
import {
  readerHostStyle,
  readerStylesheet,
  sanitizeArticleHtml,
  type ReaderColors,
  type ReaderPrefs,
} from "@/lib/reader";
import { formatDate } from "./ArticleList";
import { ReaderSettings } from "./ReaderSettings";
import { IconButton, PaneHeader, shortcutOf } from "./ui";

export function openExternal(url: string) {
  // Browser.OpenURL needs the desktop runtime; fall back for server mode.
  Browser.OpenURL(url).catch(() => window.open(url, "_blank", "noopener"));
}

interface ReaderProps {
  feedsState: FeedsState;
  keybinds?: Keybinds;
  prefs: ReaderPrefs;
  readerTheme: string;
  colors: ReaderColors;
  onPrefsChange: (prefs: ReaderPrefs) => void;
  onThemeChange: (theme: string) => void;
  onPrefsReset: () => void;
  fullMode: boolean;
  loadingFull: boolean;
  fullError: string | null;
  onToggleFullContent: () => void;
  listCollapsed: boolean;
  onShowList: () => void;
  maximized: boolean;
  onToggleMaximize: () => void;
  onEscape: () => void;
  readerRef: React.RefObject<HTMLDivElement | null>;
}

export function Reader({
  feedsState,
  keybinds,
  prefs,
  readerTheme,
  colors,
  onPrefsChange,
  onThemeChange,
  onPrefsReset,
  fullMode,
  loadingFull,
  fullError,
  onToggleFullContent,
  listCollapsed,
  onShowList,
  maximized,
  onToggleMaximize,
  onEscape,
  readerRef,
}: ReaderProps) {
  const { selected: article, toggleRead, toggleStar, feedOf } = feedsState;
  const shadowHostRef = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(null);

  const displayedHtml = fullMode && article?.fullContent ? article.fullContent : (article?.content ?? "");
  const feedTitle = article ? feedOf(article)?.title : undefined;

  // Render article inside an open Shadow DOM so its CSS is isolated from the
  // app without trapping keyboard focus inside a sandboxed iframe.
  useEffect(() => {
    const host = shadowHostRef.current;
    if (!host || !article) return;

    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const metaText = [feedTitle, article.author].filter(Boolean).join(" · ");

    const style = document.createElement("style");
    style.textContent = readerStylesheet;

    const main = document.createElement("main");

    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = metaText;

    const h1 = document.createElement("h1");
    h1.className = "title";
    const titleLink = document.createElement("a");
    titleLink.href = article.url;
    titleLink.textContent = article.title;
    h1.append(titleLink);

    const date = document.createElement("p");
    date.className = "meta";
    date.textContent = formatDate(article.publishedAt, true);

    const content = document.createElement("div");
    content.className = "content";
    content.innerHTML = sanitizeArticleHtml(displayedHtml || article.summary);

    main.append(meta, h1, date, content);
    root.replaceChildren(style, main);

    const onClick = (e: Event) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      e.preventDefault();
      openExternal(link.href);
    };
    root.addEventListener("click", onClick);
    if (lastId.current !== article.id) {
      lastId.current = article.id;
      readerRef.current?.scrollTo({ top: 0 });
    }

    return () => root.removeEventListener("click", onClick);
  }, [
    article?.id,
    displayedHtml,
    article?.summary,
    article?.title,
    article?.url,
    article?.author,
    article?.publishedAt,
    feedTitle,
    readerRef,
  ]);

  return (
    <div className="flex h-full flex-col" style={{ background: colors.background }}>
      <PaneHeader className="bg-background">
        {listCollapsed && (
          <IconButton label="Mostrar lista" shortcut={shortcutOf(keybinds, "toggle-list")} onPress={onShowList}>
            <PanelLeftOpen className="size-4" />
          </IconButton>
        )}
        {article && (
          <>
            <IconButton
              label={article.starred ? "Remover dos favoritos" : "Favoritar"}
              shortcut={shortcutOf(keybinds, "toggle-star")}
              active={article.starred}
              onPress={() => toggleStar(article.id)}
            >
              <Star className="size-4" fill={article.starred ? "currentColor" : "none"} />
            </IconButton>
            <IconButton
              label={article.read ? "Marcar como não lido" : "Marcar como lido"}
              shortcut={shortcutOf(keybinds, "toggle-read")}
              onPress={() => toggleRead(article.id)}
            >
              {article.read ? <Circle className="size-4" /> : <CircleDot className="size-4" />}
            </IconButton>
            <IconButton
              label={fullMode && article.fullContent ? "Mostrar conteúdo original do RSS" : "Carregar artigo completo"}
              shortcut={shortcutOf(keybinds, "fetch-full-content")}
              active={fullMode && !!article.fullContent}
              isDisabled={loadingFull}
              onPress={onToggleFullContent}
            >
              {loadingFull ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
            </IconButton>
            {loadingFull && (
              <span className="ml-1 text-xs text-muted-foreground">Carregando artigo completo...</span>
            )}
          </>
        )}
        <div className="ml-auto flex">
          {article && (
            <IconButton
              label="Abrir no navegador"
              shortcut={shortcutOf(keybinds, "open-in-browser")}
              onPress={() => openExternal(article.url)}
            >
              <ExternalLink className="size-4" />
            </IconButton>
          )}
          <ReaderSettings
            prefs={prefs}
            readerTheme={readerTheme}
            onChange={onPrefsChange}
            onThemeChange={onThemeChange}
            onReset={onPrefsReset}
          />
          <IconButton
            label={maximized ? "Restaurar painéis" : "Expandir leitor"}
            shortcut={shortcutOf(keybinds, "maximize-reader")}
            onPress={onToggleMaximize}
          >
            {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </IconButton>
        </div>
      </PaneHeader>

      {article ? (
        <>
          {fullError && (
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/60 px-4 py-2 text-xs text-muted-foreground">
              <span className="truncate">Não foi possível extrair o artigo completo ({fullError}). Exibindo resumo do feed.</span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleFullContent}
                  className="rounded px-2 py-0.5 text-foreground hover:bg-accent"
                >
                  Tentar novamente
                </button>
                <button
                  type="button"
                  onClick={() => openExternal(article.url)}
                  className="rounded px-2 py-0.5 text-primary hover:bg-accent"
                >
                  Abrir no navegador
                </button>
              </div>
            </div>
          )}
          <div
            ref={readerRef}
            data-pane="reader"
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onEscape();
              }
            }}
            className="flex-1 overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <div ref={shadowHostRef} style={readerHostStyle(prefs, colors)} />
          </div>
        </>
      ) : (
        <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
          <div className="text-center">
            <p>Nenhum artigo selecionado</p>
            <p className="mt-1 text-xs">
              <kbd className="font-mono">{shortcutOf(keybinds, "next-article")}</kbd> /{" "}
              <kbd className="font-mono">{shortcutOf(keybinds, "prev-article")}</kbd> para navegar
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
