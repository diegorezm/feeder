import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Events } from "@wailsio/runtime";
import { useEffect, useRef, useState } from "react";
import { Group, Panel, Separator, useDefaultLayout, usePanelRef, type PanelImperativeHandle } from "react-resizable-panels";
import type { App as AppConfig, Keybinds, Reader as ReaderConfig, Settings } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import { ConfigService } from "@bindings/github.com/diegorezm/feeder/internal/services";
import { AddFeedModal } from "@/components/AddFeedModal";
import { ArticleList } from "@/components/ArticleList";
import { KeybindsHelpModal } from "@/components/KeybindsHelpModal";
import { openExternal, Reader } from "@/components/Reader";
import { SettingsModal } from "@/components/SettingsModal";
import { Sidebar } from "@/components/Sidebar";
import { useFeeds } from "@/hooks/useFeeds";
import { useKeybinds } from "@/hooks/useKeybinds";
import type { ReaderPrefs } from "@/lib/reader";
import { resolveReaderColors } from "@/lib/readerThemes";
import { applyTheme } from "@/lib/theme";

const separatorClass =
  "relative z-10 w-px bg-border outline-none before:pointer-events-none before:absolute before:inset-y-0 before:-left-px before:w-[3px] before:transition-colors data-[separator=hover]:before:bg-ring data-[separator=active]:before:bg-ring data-[separator=focus]:before:bg-ring";

const DEFAULT_READER: ReaderConfig = {
  fontFamily: "Georgia, 'Noto Serif', serif",
  fontSize: 18,
  lineHeight: 1.7,
  maxWidth: 70,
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
  const [fullModeId, setFullModeId] = useState<string | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);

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
  const fullMode = !!article && fullModeId === article.id;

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
    }
  };

  const setFontSize = (delta: number) => {
    if (!settings) return;
    const fontSize = Math.min(40, Math.max(10, settings.reader.fontSize + delta));
    void saveReader({ ...settings.reader, fontSize });
  };

  const toggleFullContent = async () => {
    if (!article || loadingFull) return;
    if (fullMode) {
      setFullModeId(null);
      return;
    }
    if (article.fullContent) {
      setFullModeId(article.id);
      return;
    }
    setLoadingFull(true);
    try {
      await feedsState.fetchFullContent(article.id);
      setFullModeId(article.id);
    } finally {
      setLoadingFull(false);
    }
  };

  const scrollReader = (dir: 1 | -1) => {
    const el = readerRef.current;
    el?.scrollBy({ top: dir * el.clientHeight * 0.85, behavior: "smooth" });
  };

  const focusList = () => {
    listPanel.current?.expand();
    requestAnimationFrame(() => focusPane("list"));
  };

  useKeybinds(settings?.keybinds, {
    "next-article": feedsState.nextArticle,
    "prev-article": feedsState.prevArticle,
    "go-top": feedsState.firstArticle,
    "go-bottom": feedsState.lastArticle,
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
      requestAnimationFrame(() => readerRef.current?.focus());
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
      sidebarPanel.current?.expand();
      requestAnimationFrame(() => focusPane("sidebar"));
    },
    "focus-list": focusList,
    "scroll-down": () => scrollReader(1),
    "scroll-up": () => scrollReader(-1),
    "reader-font-up": () => setFontSize(1),
    "reader-font-down": () => setFontSize(-1),
    "toggle-sidebar": () => toggle(sidebarPanel.current),
    "toggle-list": () => toggle(listPanel.current),
    "maximize-reader": toggleMaximize,
    settings: () => setSettingsOpen(true),
    "add-feed": () => setAddFeedOpen(true),
    help: () => setHelpOpen(true),
  });

  if (error) {
    return <div className="p-6 text-sm">Erro ao carregar configuração: {String(error)}</div>;
  }
  if (!settings) return null;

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
        >
          <Sidebar
            feedsState={feedsState}
            keybinds={settings.keybinds}
            onCollapse={() => sidebarPanel.current?.collapse()}
            onAddFeed={() => setAddFeedOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHelp={() => setHelpOpen(true)}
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
        <Panel id="reader" minSize="25%">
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
        onSaveApp={saveApp}
        onSaveReader={saveReader}
        onSaveKeybinds={saveKeybinds}
      />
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
