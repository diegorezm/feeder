import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Group, Panel, Separator, useDefaultLayout, usePanelRef, type PanelImperativeHandle } from "react-resizable-panels";
import { ConfigService } from "@bindings/github.com/diegorezm/feeder/internal/services";
import type { Settings } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import { ArticleList } from "@/components/ArticleList";
import { openExternal, Reader } from "@/components/Reader";
import { Sidebar } from "@/components/Sidebar";
import { useFeeds } from "@/hooks/useFeeds";
import { useKeybinds } from "@/hooks/useKeybinds";
import type { ReaderColors, ReaderPrefs } from "@/lib/reader";
import { applyTheme } from "@/lib/theme";

const separatorClass =
  "relative z-10 w-px bg-border outline-none before:pointer-events-none before:absolute before:inset-y-0 before:-left-px before:w-[3px] before:transition-colors data-[separator=hover]:before:bg-ring data-[separator=active]:before:bg-ring data-[separator=focus]:before:bg-ring";

function prefsFrom(settings: Settings): ReaderPrefs {
  const r = settings.reader;
  return { fontFamily: r.fontFamily, fontSize: r.fontSize, lineHeight: r.lineHeight, maxWidth: r.maxWidth };
}

function colorsFrom(settings: Settings): ReaderColors {
  const c = { ...settings.theme.colors, ...(settings.reader.theme !== "app" ? settings.reader.colors : {}) };
  return {
    background: c.background ?? "#1d1b1a",
    foreground: c.foreground ?? "#ece7e3",
    muted: c["muted-foreground"] ?? "#a39b94",
    accent: c.primary ?? "#f0a37a",
    border: c.border ?? "#3a3532",
  };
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
  const { data: settings, error } = useQuery({
    queryKey: ["settings"],
    queryFn: () => ConfigService.Get(),
  });

  const feedsState = useFeeds();
  const [prefsOverride, setPrefsOverride] = useState<ReaderPrefs | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);

  const sidebarPanel = usePanelRef();
  const listPanel = usePanelRef();
  const readerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const layout = useDefaultLayout({ id: "feeder-layout", storage: localStorage });

  useEffect(() => {
    if (settings) applyTheme(settings.theme);
  }, [settings]);

  const prefs = prefsOverride ?? (settings ? prefsFrom(settings) : null);
  const maximized = sidebarCollapsed && listCollapsed;
  const article = feedsState.selected;

  const toggleMaximize = () => {
    if (maximized) {
      sidebarPanel.current?.expand();
      listPanel.current?.expand();
    } else {
      sidebarPanel.current?.collapse();
      listPanel.current?.collapse();
    }
  };

  const setFontSize = (delta: number) =>
    prefs && setPrefsOverride({ ...prefs, fontSize: Math.min(40, Math.max(10, prefs.fontSize + delta)) });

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
  });

  if (error) {
    return <div className="p-6 text-sm">Erro ao carregar configuração: {String(error)}</div>;
  }
  if (!settings || !prefs) return null;

  return (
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
          prefs={prefs}
          colors={colorsFrom(settings)}
          onPrefsChange={setPrefsOverride}
          onPrefsReset={() => setPrefsOverride(null)}
          listCollapsed={listCollapsed}
          onShowList={() => listPanel.current?.expand()}
          maximized={maximized}
          onToggleMaximize={toggleMaximize}
          onEscape={focusList}
          readerRef={readerRef}
        />
      </Panel>
    </Group>
  );
}
