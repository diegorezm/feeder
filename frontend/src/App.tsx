import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Events } from "@wailsio/runtime";
import {
  BookOpen,
  CalendarDays,
  CheckCheck,
  Circle,
  ExternalLink,
  FileText,
  Folder,
  HelpCircle,
  Inbox,
  Maximize2,
  Palette,
  PanelLeft,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Star,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Group, Panel, Separator, useDefaultLayout, usePanelRef, type PanelImperativeHandle } from "react-resizable-panels";
import type {
  App as AppConfig,
  Keybinds,
  Reader as ReaderConfig,
  Settings,
} from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import { ConfigService } from "@bindings/github.com/diegorezm/feeder/internal/services";
import { AddFeedModal } from "@/components/AddFeedModal";
import { ArticleList } from "@/components/ArticleList";
import { CommandPalette, type CommandItem } from "@/components/CommandPalette";
import { KeybindsHelpModal } from "@/components/KeybindsHelpModal";
import { openExternal, Reader } from "@/components/Reader";
import { SettingsModal } from "@/components/SettingsModal";
import { Sidebar } from "@/components/Sidebar";
import { FeedIcon, shortcutOf } from "@/components/ui";
import { useFeeds } from "@/hooks/useFeeds";
import { useKeybinds } from "@/hooks/useKeybinds";
import type { ReaderPrefs } from "@/lib/reader";
import { readerThemePresets, resolveReaderColors } from "@/lib/readerThemes";
import { applyTheme } from "@/lib/theme";

const separatorClass =
  "relative z-10 w-px bg-border outline-none before:pointer-events-none before:absolute before:inset-y-0 before:-left-px before:w-[3px] before:transition-colors data-[separator=hover]:before:bg-ring data-[separator=active]:before:bg-ring data-[separator=focus]:before:bg-ring";

const DEFAULT_READER: ReaderConfig = {
  fontFamily: "Georgia, 'Noto Serif', serif",
  fontSize: 18,
  lineHeight: 1.7,
  maxWidth: 70,
  autoFullContent: true,
  theme: "app",
  colors: {},
};

function prefsFrom(r: ReaderConfig): ReaderPrefs {
  return { fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: r.lineHeight, maxWidth: r.maxWidth };
}

const toggle = (panel: PanelImperativeHandle | null) => {
  if (!panel) return;
  if (panel.isCollapsed()) panel.expand();
  else panel.collapse();
};

type Pane = "sidebar" | "list" | "reader";

function getActivePane(maximized: boolean): Pane {
  if (maximized) return "reader";
  const el = document.activeElement;
  const pane = el instanceof Element ? el.closest<HTMLElement>("[data-pane]")?.dataset.pane : undefined;
  if (pane === "sidebar" || pane === "list" || pane === "reader") return pane;
  return "list";
}

/** Focus the selected item of a pane, or its first item. */
function focusPane(pane: "sidebar" | "list") {
  const root = document.querySelector<HTMLElement>(`[data-pane="${pane}"]`);
  const item =
    root?.querySelector<HTMLElement>('[aria-selected="true"]') ??
    root?.querySelector<HTMLElement>('[role="option"], [role="row"]');
  (item ?? root)?.focus();
}

export default function App() {
  const qc = useQueryClient();

  const { data: settings, error } = useQuery({
    queryKey: ["settings"],
    queryFn: () => ConfigService.Get(),
  });

  const { data: themes = ["dark", "light"] } = useQuery({
    queryKey: ["themes"],
    queryFn: async () => (await ConfigService.ListThemes()) ?? ["dark", "light"],
  });

  const { data: defaultKeybinds = {} } = useQuery({
    queryKey: ["defaultKeybinds"],
    queryFn: async () => (await ConfigService.DefaultKeybinds()) ?? {},
  });

  useEffect(() => {
    const off = Events.On("config:changed", () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      void qc.invalidateQueries({ queryKey: ["themes"] });
    });
    return () => off();
  }, [qc]);

  const feedsState = useFeeds();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [addFeedOpen, setAddFeedOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [rawModeId, setRawModeId] = useState<string | null>(null);
  const [loadingFullId, setLoadingFullId] = useState<string | null>(null);
  const [fullError, setFullError] = useState<{ id: string; message: string } | null>(null);
  const failedFullIds = useRef<Set<string>>(new Set());

  const sidebarPanel = usePanelRef();
  const listPanel = usePanelRef();
  const readerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const layout = useDefaultLayout({ id: "feeder-layout", storage: localStorage });

  useEffect(() => {
    if (settings) applyTheme(settings.theme);
  }, [settings]);

  const maximized = sidebarCollapsed && listCollapsed;
  const article = feedsState.selected;
  const fullMode = !!article && rawModeId !== article.id;
  const loadingFull = !!article && loadingFullId === article.id;
  const fullErrorMsg = article && fullError?.id === article.id ? fullError.message : null;

  const updateSettingsCache = (next: Settings) => qc.setQueryData(["settings"], next);

  const saveApp = async (app: AppConfig) => {
    const next = await ConfigService.SaveApp(app);
    updateSettingsCache(next);
  };

  const saveReader = async (reader: ReaderConfig) => {
    const next = await ConfigService.SaveReader(reader);
    updateSettingsCache(next);
  };

  const saveKeybinds = async (keybinds: Keybinds) => {
    const next = await ConfigService.SaveKeybinds(keybinds);
    updateSettingsCache(next);
  };

  const toggleMaximize = () => {
    if (maximized) {
      sidebarPanel.current?.expand();
      listPanel.current?.expand();
    } else {
      sidebarPanel.current?.collapse();
      listPanel.current?.collapse();
      requestAnimationFrame(() => readerRef.current?.focus());
    }
  };

  const setFontSize = (delta: number) => {
    if (!settings) return;
    const fontSize = Math.min(40, Math.max(10, settings.reader.fontSize + delta));
    void saveReader({ ...settings.reader, fontSize });
  };

  const loadFullContent = async (articleId: string) => {
    setLoadingFullId(articleId);
    setFullError((prev) => (prev?.id === articleId ? null : prev));
    try {
      await feedsState.fetchFullContent(articleId);
      failedFullIds.current.delete(articleId);
    } catch (err) {
      failedFullIds.current.add(articleId);
      setFullError({ id: articleId, message: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoadingFullId((curr) => (curr === articleId ? null : curr));
    }
  };

  // Automatically fetch the full article when opening one without cached
  // fullContent (debounced slightly so rapid j/k navigation doesn't spam HTTP).
  const autoFull = settings?.reader.autoFullContent ?? true;
  useEffect(() => {
    if (!article || !autoFull || !fullMode || article.fullContent) return;
    if (failedFullIds.current.has(article.id)) return;
    const id = article.id;
    const timer = setTimeout(() => void loadFullContent(id), 200);
    return () => clearTimeout(timer);
  }, [article?.id, article?.fullContent, autoFull, fullMode]);

  const toggleFullContent = async () => {
    if (!article || loadingFull) return;
    if (fullMode && article.fullContent) {
      setRawModeId(article.id);
      return;
    }
    setRawModeId(null);
    if (article.fullContent) return;
    await loadFullContent(article.id);
  };

  const scrollReader = (dir: 1 | -1, fraction = 0.85) => {
    const el = readerRef.current;
    el?.scrollBy({ top: dir * el.clientHeight * fraction, behavior: "smooth" });
  };

  const scrollReaderLine = (dir: 1 | -1) => {
    readerRef.current?.scrollBy({ top: dir * 100 });
  };

  const focusSidebar = () => {
    sidebarPanel.current?.expand();
    requestAnimationFrame(() => focusPane("sidebar"));
  };

  const focusList = () => {
    listPanel.current?.expand();
    requestAnimationFrame(() => focusPane("list"));
  };

  const focusReader = () => {
    if (!article && feedsState.articles.length > 0) {
      feedsState.firstArticle();
    }
    requestAnimationFrame(() => readerRef.current?.focus());
  };

  useKeybinds(settings?.keybinds, {
    "next-article": () => {
      const pane = getActivePane(maximized);
      if (pane === "reader") {
        scrollReaderLine(1);
      } else if (pane === "sidebar") {
        feedsState.nextSource();
        requestAnimationFrame(() => focusPane("sidebar"));
      } else {
        feedsState.nextArticle();
      }
    },
    "prev-article": () => {
      const pane = getActivePane(maximized);
      if (pane === "reader") {
        scrollReaderLine(-1);
      } else if (pane === "sidebar") {
        feedsState.prevSource();
        requestAnimationFrame(() => focusPane("sidebar"));
      } else {
        feedsState.prevArticle();
      }
    },
    "go-top": () => {
      if (getActivePane(maximized) === "reader") {
        readerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        feedsState.firstArticle();
      }
    },
    "go-bottom": () => {
      const el = readerRef.current;
      if (getActivePane(maximized) === "reader" && el) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      } else {
        feedsState.lastArticle();
      }
    },
    "go-all": () => feedsState.setFilter("all"),
    "go-unread": () => feedsState.setFilter("unread"),
    "go-starred": () => feedsState.setFilter("starred"),
    "next-feed": feedsState.nextSource,
    "prev-feed": feedsState.prevSource,
    "open-article": () => {
      const focusedKey = document.activeElement
        ?.closest<HTMLElement>('[data-pane="list"] [data-key]')
        ?.dataset.key;
      if (focusedKey) feedsState.select(focusedKey);
      focusReader();
    },
    "open-in-browser": () => article && openExternal(article.url),
    "toggle-read": () => article && feedsState.toggleRead(article.id),
    "toggle-star": () => article && feedsState.toggleStar(article.id),
    "mark-all-read": feedsState.markAllRead,
    "fetch-full-content": () => void toggleFullContent(),
    refresh: () => void feedsState.syncAll(),
    search: () => {
      listPanel.current?.expand();
      requestAnimationFrame(() => searchRef.current?.focus());
    },
    "focus-sidebar": () => {
      const pane = getActivePane(maximized);
      if (pane === "reader") focusList();
      else focusSidebar();
    },
    "focus-list": () => {
      const pane = getActivePane(maximized);
      if (pane === "sidebar") focusList();
      else focusReader();
    },
    "scroll-down": () => scrollReader(1, 0.85),
    "scroll-up": () => scrollReader(-1, 0.85),
    "scroll-half-down": () => scrollReader(1, 0.5),
    "scroll-half-up": () => scrollReader(-1, 0.5),
    "reader-font-up": () => setFontSize(1),
    "reader-font-down": () => setFontSize(-1),
    "toggle-sidebar": () => toggle(sidebarPanel.current),
    "toggle-list": () => toggle(listPanel.current),
    "maximize-reader": toggleMaximize,
    "command-palette": () => setPaletteOpen(true),
    settings: () => setSettingsOpen(true),
    "add-feed": () => setAddFeedOpen(true),
    help: () => setHelpOpen(true),
  });

  if (error) {
    return <div className="p-6 text-sm">Erro ao carregar configuração: {String(error)}</div>;
  }
  if (!settings) return null;

  const kb = settings.keybinds;
  const commands: CommandItem[] = [
    {
      id: "sync",
      group: "Ações",
      label: "Atualizar todos os feeds",
      keywords: "sync refresh reload",
      shortcut: shortcutOf(kb, "refresh"),
      icon: <RefreshCw className="size-3.5" />,
      onRun: () => void feedsState.syncAll(),
    },
    {
      id: "add-feed",
      group: "Ações",
      label: "Adicionar feed ou importar OPML",
      keywords: "rss atom newsboat",
      shortcut: shortcutOf(kb, "add-feed"),
      icon: <Plus className="size-3.5" />,
      onRun: () => setAddFeedOpen(true),
    },
    {
      id: "mark-all-read",
      group: "Ações",
      label: "Marcar todos os artigos como lidos",
      shortcut: shortcutOf(kb, "mark-all-read"),
      icon: <CheckCheck className="size-3.5" />,
      onRun: feedsState.markAllRead,
    },
    {
      id: "settings",
      group: "Ações",
      label: "Abrir configurações",
      keywords: "config yaml preferences",
      shortcut: shortcutOf(kb, "settings"),
      icon: <SettingsIcon className="size-3.5" />,
      onRun: () => setSettingsOpen(true),
    },
    {
      id: "help",
      group: "Ações",
      label: "Mostrar atalhos de teclado",
      keywords: "keybinds shortcuts ajuda",
      shortcut: shortcutOf(kb, "help"),
      icon: <HelpCircle className="size-3.5" />,
      onRun: () => setHelpOpen(true),
    },
    ...(article
      ? [
          {
            id: "full-content",
            group: "Artigo atual",
            label: fullMode && article.fullContent ? "Mostrar conteúdo original do RSS" : "Carregar artigo completo (readability)",
            shortcut: shortcutOf(kb, "fetch-full-content"),
            icon: <FileText className="size-3.5" />,
            onRun: () => void toggleFullContent(),
          },
          {
            id: "toggle-read",
            group: "Artigo atual",
            label: article.read ? "Marcar como não lido" : "Marcar como lido",
            shortcut: shortcutOf(kb, "toggle-read"),
            icon: <Circle className="size-3.5" />,
            onRun: () => feedsState.toggleRead(article.id),
          },
          {
            id: "toggle-star",
            group: "Artigo atual",
            label: article.starred ? "Remover dos favoritos" : "Favoritar artigo",
            shortcut: shortcutOf(kb, "toggle-star"),
            icon: <Star className="size-3.5" />,
            onRun: () => feedsState.toggleStar(article.id),
          },
          {
            id: "open-browser",
            group: "Artigo atual",
            label: "Abrir no navegador externo",
            shortcut: shortcutOf(kb, "open-in-browser"),
            icon: <ExternalLink className="size-3.5" />,
            onRun: () => openExternal(article.url),
          },
        ]
      : []),
    {
      id: "toggle-sidebar",
      group: "Layout",
      label: sidebarCollapsed ? "Mostrar barra lateral" : "Recolher barra lateral",
      shortcut: shortcutOf(kb, "toggle-sidebar"),
      icon: <PanelLeft className="size-3.5" />,
      onRun: () => toggle(sidebarPanel.current),
    },
    {
      id: "toggle-list",
      group: "Layout",
      label: listCollapsed ? "Mostrar lista de artigos" : "Recolher lista de artigos",
      shortcut: shortcutOf(kb, "toggle-list"),
      icon: <PanelLeft className="size-3.5" />,
      onRun: () => toggle(listPanel.current),
    },
    {
      id: "maximize-reader",
      group: "Layout",
      label: maximized ? "Restaurar painéis" : "Expandir leitor em tela cheia",
      shortcut: shortcutOf(kb, "maximize-reader"),
      icon: <Maximize2 className="size-3.5" />,
      onRun: toggleMaximize,
    },
    {
      id: "view-all",
      group: "Visões e filtros",
      label: "Todos os artigos",
      icon: <Inbox className="size-3.5" />,
      onRun: () => feedsState.setSource("all"),
    },
    {
      id: "view-today",
      group: "Visões e filtros",
      label: "Hoje",
      icon: <CalendarDays className="size-3.5" />,
      onRun: () => feedsState.setSource("today"),
    },
    {
      id: "filter-all",
      group: "Visões e filtros",
      label: "Filtro: Todos",
      shortcut: shortcutOf(kb, "go-all"),
      icon: <Inbox className="size-3.5" />,
      onRun: () => feedsState.setFilter("all"),
    },
    {
      id: "filter-unread",
      group: "Visões e filtros",
      label: "Filtro: Não lidos",
      shortcut: shortcutOf(kb, "go-unread"),
      icon: <Circle className="size-3.5" />,
      onRun: () => feedsState.setFilter("unread"),
    },
    {
      id: "filter-starred",
      group: "Visões e filtros",
      label: "Filtro: Favoritos",
      shortcut: shortcutOf(kb, "go-starred"),
      icon: <Star className="size-3.5" />,
      onRun: () => feedsState.setFilter("starred"),
    },
    ...themes.map((t) => ({
      id: `app-theme-${t}`,
      group: "Tema do aplicativo",
      label: `Tema do app: ${t}`,
      keywords: "aparencia cores theme",
      icon: <Palette className="size-3.5" />,
      onRun: () => void saveApp({ theme: t, refreshMinutes: settings.app.refreshMinutes }),
    })),
    ...readerThemePresets.map((t) => ({
      id: `reader-theme-${t.id}`,
      group: "Tema do leitor",
      label: `Tema do leitor: ${t.label}`,
      keywords: "reader leitura cores",
      icon: <BookOpen className="size-3.5" />,
      onRun: () => void saveReader({ ...settings.reader, theme: t.id }),
    })),
    ...feedsState.categories.map((cat) => ({
      id: `cat-${cat.id}`,
      group: "Categorias",
      label: cat.title,
      icon: <Folder className="size-3.5" />,
      onRun: () => feedsState.setSource(`cat:${cat.id}`),
    })),
    ...feedsState.feeds.map((feed) => ({
      id: `feed-${feed.id}`,
      group: "Feeds",
      label: feed.title,
      keywords: feed.siteUrl,
      icon: <FeedIcon title={feed.title} iconData={feed.iconData} className="size-3.5" />,
      onRun: () => feedsState.setSource(`feed:${feed.id}`),
    })),
  ];

  return (
    <>
      <Group
        id="feeder-layout"
        defaultLayout={layout.defaultLayout}
        onLayoutChanged={layout.onLayoutChanged}
        className="h-full"
      >
        <Panel
          id="sidebar"
          panelRef={sidebarPanel}
          collapsible
          defaultSize={260}
          minSize={180}
          maxSize={420}
          groupResizeBehavior="preserve-pixel-size"
          onResize={(size) => setSidebarCollapsed(size.inPixels < 1)}
          className="group/pane"
        >
          <Sidebar
            feedsState={feedsState}
            keybinds={settings.keybinds}
            onCollapse={() => sidebarPanel.current?.collapse()}
            onAddFeed={() => setAddFeedOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
            onOpenPalette={() => setPaletteOpen(true)}
          />
        </Panel>
        <Separator className={separatorClass} />
        <Panel
          id="list"
          panelRef={listPanel}
          collapsible
          defaultSize={420}
          minSize={280}
          maxSize="60%"
          groupResizeBehavior="preserve-pixel-size"
          onResize={(size) => setListCollapsed(size.inPixels < 1)}
          className="group/pane"
        >
          <ArticleList
            feedsState={feedsState}
            keybinds={settings.keybinds}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={() => toggle(sidebarPanel.current)}
            onCollapse={() => listPanel.current?.collapse()}
            searchRef={searchRef}
          />
        </Panel>
        <Separator className={separatorClass} />
        <Panel id="reader" minSize="25%" className="group/pane">
          <Reader
            feedsState={feedsState}
            keybinds={settings.keybinds}
            prefs={prefsFrom(settings.reader)}
            readerTheme={settings.reader.theme}
            colors={resolveReaderColors(settings.theme.colors, settings.reader)}
            onPrefsChange={(p) => void saveReader({ ...settings.reader, ...p })}
            onThemeChange={(theme) => void saveReader({ ...settings.reader, theme })}
            onPrefsReset={() => void saveReader({ ...DEFAULT_READER })}
            fullMode={fullMode}
            loadingFull={loadingFull}
            fullError={fullErrorMsg}
            onToggleFullContent={() => void toggleFullContent()}
            listCollapsed={listCollapsed}
            onShowList={() => listPanel.current?.expand()}
            maximized={maximized}
            onToggleMaximize={toggleMaximize}
            onEscape={focusList}
            readerRef={readerRef}
          />
        </Panel>
      </Group>

      <SettingsModal
        isOpen={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        themes={themes}
        defaultKeybinds={defaultKeybinds}
        feedsCount={feedsState.feeds.length}
        categoriesCount={feedsState.categories.length}
        onSaveApp={saveApp}
        onSaveReader={saveReader}
        onSaveKeybinds={saveKeybinds}
        onOpenAddFeed={() => setAddFeedOpen(true)}
        onImportOPML={feedsState.importOPML}
        onExportOPML={feedsState.exportOPML}
      />
      <CommandPalette isOpen={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
      <KeybindsHelpModal isOpen={helpOpen} onOpenChange={setHelpOpen} keybinds={settings.keybinds} />
      <AddFeedModal
        isOpen={addFeedOpen}
        onOpenChange={setAddFeedOpen}
        categories={feedsState.categories}
        onAddFeed={feedsState.addFeed}
        onCreateCategory={feedsState.createCategory}
        onImportOPML={feedsState.importOPML}
        onExportOPML={feedsState.exportOPML}
      />
    </>
  );
}
