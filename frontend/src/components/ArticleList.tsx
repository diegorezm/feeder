import { useVirtualizer } from "@tanstack/react-virtual";
import { CheckCheck, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  Button,
  Input,
  ListBox,
  ListBoxItem,
  SearchField,
  ToggleButton,
  ToggleButtonGroup,
  type Selection,
} from "react-aria-components";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import type { FeedsState } from "@/hooks/useFeeds";
import type { ListFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FeedIcon, IconButton, PaneHeader, shortcutOf } from "./ui";

const filters: { id: ListFilter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "unread", label: "Não lidos" },
  { id: "starred", label: "Favoritos" },
];

export function formatDate(iso: string, withTime = false) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return withTime ? `Hoje às ${time}` : time;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return withTime ? `Ontem às ${time}` : "Ontem";
  const date = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  return withTime ? `${date} às ${time}` : date;
}

interface ArticleListProps {
  feedsState: FeedsState;
  keybinds?: Keybinds;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onCollapse: () => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
}

export function ArticleList({
  feedsState,
  keybinds,
  sidebarCollapsed,
  onToggleSidebar,
  onCollapse,
  searchRef,
}: ArticleListProps) {
  // @tanstack/react-virtual mutates its virtualizer instance in place, so opt
  // out of React Compiler memoization here to keep scroll updates live.
  "use no memo";

  const { articles, selected, source, filter, setFilter, query, setQuery, select, markAllRead, feedOf, sourceTitle } =
    feedsState;
  const listRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: articles.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => 96,
    overscan: 8,
    getItemKey: (index) => articles[index]?.id ?? index,
  });

  // Keep the selected article visible when it changes via keybinds.
  useEffect(() => {
    if (!selected) return;
    const idx = articles.findIndex((a) => a.id === selected.id);
    if (idx !== -1) {
      virtualizer.scrollToIndex(idx, { align: "auto", behavior: "smooth" });
    }
  }, [selected?.id]);

  return (
    <div className="flex h-full flex-col">
      <PaneHeader>
        <IconButton
          label={sidebarCollapsed ? "Mostrar barra lateral" : "Recolher barra lateral"}
          shortcut={shortcutOf(keybinds, "toggle-sidebar")}
          onPress={onToggleSidebar}
        >
          {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </IconButton>
        <h2 className="ml-1 truncate text-sm font-semibold">{sourceTitle(source)}</h2>
        <div className="ml-auto flex">
          <IconButton label="Marcar todos como lidos" shortcut={shortcutOf(keybinds, "mark-all-read")} onPress={markAllRead}>
            <CheckCheck className="size-4" />
          </IconButton>
          <IconButton label="Recolher lista" shortcut={shortcutOf(keybinds, "toggle-list")} onPress={onCollapse}>
            <PanelLeftClose className="size-4" />
          </IconButton>
        </div>
      </PaneHeader>

      <div className="flex flex-col gap-2 border-b border-border p-2">
        <SearchField
          aria-label="Buscar artigos"
          value={query}
          onChange={setQuery}
          onKeyDown={(e) => e.key === "Escape" && !query && (e.target as HTMLElement).blur()}
          className="group relative flex items-center"
        >
          <Search className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" />
          <Input
            ref={searchRef}
            placeholder={`Buscar  ${shortcutOf(keybinds, "search") ?? ""}`}
            className="h-8 w-full rounded-md border border-border bg-background pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-ring [&::-webkit-search-cancel-button]:hidden"
          />
          <Button className="absolute right-1.5 grid size-5 place-items-center rounded text-muted-foreground group-empty:hidden hover:text-foreground">
            <X className="size-3.5" />
          </Button>
        </SearchField>

        <ToggleButtonGroup
          aria-label="Filtro"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[filter]}
          onSelectionChange={(keys: Selection) => {
            const [key] = keys as Set<ListFilter>;
            if (key) setFilter(key);
          }}
          className="grid grid-cols-3 rounded-md bg-muted p-0.5"
        >
          {filters.map((f) => (
            <ToggleButton
              key={f.id}
              id={f.id}
              className="h-7 rounded text-xs font-medium text-muted-foreground outline-none selected:bg-background selected:text-foreground selected:shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
            >
              {f.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>

      <div ref={listRef} data-pane="list" className="flex-1 overflow-y-auto p-1.5">
        <ListBox
          aria-label="Artigos"
          selectionMode="single"
          selectionBehavior="replace"
          selectedKeys={selected ? [selected.id] : []}
          onSelectionChange={(keys) => {
            const [key] = keys === "all" ? [] : [...keys];
            if (key !== undefined) select(String(key));
          }}
          renderEmptyState={() => (
            <div className="grid h-40 place-items-center text-sm text-muted-foreground">Nenhum artigo</div>
          )}
          style={articles.length > 0 ? { height: `${virtualizer.getTotalSize()}px` } : undefined}
          className="relative outline-none"
        >
          {virtualizer.getVirtualItems().map((vRow) => {
            const a = articles[vRow.index];
            if (!a) return null;
            const feed = feedOf(a);
            return (
              <ListBoxItem
                key={a.id}
                id={a.id}
                textValue={a.title}
                ref={virtualizer.measureElement}
                data-index={vRow.index}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${vRow.start}px)`,
                }}
                className={({ isSelected, isFocusVisible }) =>
                  cn(
                    "flex cursor-default flex-col gap-1 rounded-md px-3 py-2.5 outline-none",
                    "hover:bg-accent/50",
                    isSelected && "bg-accent",
                    isFocusVisible && "ring-2 ring-ring ring-inset",
                  )
                }
              >
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {feed && <FeedIcon title={feed.title} iconData={feed.iconData} className="size-3.5" />}
                  <span className="truncate">{feed?.title}</span>
                  <span>·</span>
                  <span className="shrink-0">{formatDate(a.publishedAt)}</span>
                  {!a.read && <span className="ml-auto size-2 shrink-0 rounded-full bg-unread" aria-label="Não lido" />}
                </div>
                {a.image && <img src={a.image} alt="" className="aspect-video w-full rounded object-cover" loading="lazy" />}
                <div className={cn("text-[15px] leading-snug", a.read ? "text-muted-foreground" : "font-semibold")}>
                  {a.title}
                </div>
                {a.summary && <p className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{a.summary}</p>}
              </ListBoxItem>
            );
          })}
        </ListBox>
      </div>
    </div>
  );
}
