import {
  CalendarDays,
  ChevronRight,
  Command,
  HelpCircle,
  Inbox,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Rss,
  Settings,
  Trash2,
} from "lucide-react";
import {
  Button,
  ListBox,
  ListBoxItem,
  Tree,
  TreeItem,
  TreeItemContent,
  type Key,
  type Selection,
} from "react-aria-components";
import type { Keybinds } from "@bindings/github.com/diegorezm/feeder/internal/config/models";
import type { FeedsState } from "@/hooks/useFeeds";
import type { Source } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Count, FeedIcon, IconButton, PaneHeader, shortcutOf } from "./ui";

const rowClass = ({ isSelected, isFocusVisible }: { isSelected: boolean; isFocusVisible: boolean }) =>
  cn(
    "group flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none",
    "hover:bg-accent/60",
    isSelected && "bg-accent text-accent-foreground",
    isFocusVisible && "ring-2 ring-ring ring-inset",
  );

function onlyKey(keys: Selection): Key | undefined {
  return keys === "all" ? undefined : [...keys][0];
}

interface SidebarProps {
  feedsState: FeedsState;
  keybinds?: Keybinds;
  onCollapse: () => void;
  onAddFeed: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenPalette: () => void;
}

export function Sidebar({
  feedsState,
  keybinds,
  onCollapse,
  onAddFeed,
  onOpenSettings,
  onOpenHelp,
  onOpenPalette,
}: SidebarProps) {
  const { categories, feeds, source, setSource, unreadCount, isSyncing, syncAll, deleteFeed, deleteCategory } = feedsState;
  const select = (keys: Selection) => {
    const key = onlyKey(keys);
    if (key !== undefined) setSource(String(key) as Source);
  };

  const uncategorized = feeds.filter((f) => !f.categoryId);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <PaneHeader>
        <Rss className="ml-1.5 size-4 text-primary" />
        <span className="ml-1 text-sm font-semibold">Feeder</span>
        <div className="ml-auto flex">
          <IconButton
            label="Atualizar feeds"
            shortcut={shortcutOf(keybinds, "refresh")}
            isDisabled={isSyncing}
            onPress={() => void syncAll()}
          >
            <RefreshCw className={cn("size-4", isSyncing && "animate-spin")} />
          </IconButton>
          <IconButton label="Recolher barra lateral" shortcut={shortcutOf(keybinds, "toggle-sidebar")} onPress={onCollapse}>
            <PanelLeftClose className="size-4" />
          </IconButton>
        </div>
      </PaneHeader>

      <div data-pane="sidebar" className="flex-1 overflow-y-auto p-2">
        <ListBox
          aria-label="Visões"
          selectionMode="single"
          selectedKeys={source === "all" || source === "today" ? [source] : []}
          onSelectionChange={select}
          className="flex flex-col gap-0.5 outline-none"
        >
          <ListBoxItem id="all" textValue="Todos os artigos" className={rowClass}>
            <Inbox className="size-4 text-muted-foreground" />
            Todos os artigos
            <Count value={unreadCount("all")} />
          </ListBoxItem>
          <ListBoxItem id="today" textValue="Hoje" className={rowClass}>
            <CalendarDays className="size-4 text-muted-foreground" />
            Hoje
            <Count value={unreadCount("today")} />
          </ListBoxItem>
        </ListBox>

        <div className="mt-5 mb-1 flex items-center pl-2">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Inscrições</span>
          <IconButton
            label="Adicionar feed ou OPML"
            shortcut={shortcutOf(keybinds, "add-feed")}
            onPress={onAddFeed}
            className="ml-auto size-7"
          >
            <Plus className="size-4" />
          </IconButton>
        </div>

        {categories.length === 0 && feeds.length === 0 ? (
          <div className="px-2 py-4 text-xs text-muted-foreground">
            Nenhum feed ainda. Use <kbd className="font-mono">{shortcutOf(keybinds, "add-feed") ?? "+"}</kbd> para adicionar ou
            importar OPML.
          </div>
        ) : (
          <Tree
            aria-label="Inscrições"
            selectionMode="single"
            selectedKeys={source.startsWith("cat:") || source.startsWith("feed:") ? [source] : []}
            onSelectionChange={select}
            defaultExpandedKeys={categories.map((c) => `cat:${c.id}`)}
            className="flex flex-col gap-0.5 outline-none"
          >
            {categories.map((cat) => (
              <TreeItem key={cat.id} id={`cat:${cat.id}`} textValue={cat.title} className={rowClass}>
                <TreeItemContent>
                  {({ isExpanded }) => (
                    <>
                      <Button
                        slot="chevron"
                        className="grid size-5 place-items-center rounded text-muted-foreground outline-none hover:text-foreground"
                      >
                        <ChevronRight className={cn("size-3.5 transition-transform", isExpanded && "rotate-90")} />
                      </Button>
                      <span className="truncate font-medium">{cat.title}</span>
                      <Count value={unreadCount(`cat:${cat.id}`)} />
                      <Button
                        aria-label={`Remover categoria ${cat.title}`}
                        onPress={() => void deleteCategory(cat.id)}
                        className="hidden size-5 shrink-0 place-items-center rounded text-muted-foreground outline-none group-hover:grid hover:text-foreground"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </>
                  )}
                </TreeItemContent>
                {feeds
                  .filter((f) => f.categoryId === cat.id)
                  .map((feed) => (
                    <TreeItem
                      key={feed.id}
                      id={`feed:${feed.id}`}
                      textValue={feed.title}
                      className={(state) => cn(rowClass(state), "pl-9")}
                    >
                      <TreeItemContent>
                        <FeedIcon title={feed.title} iconData={feed.iconData} />
                        <span className="truncate">{feed.title}</span>
                        <Count value={unreadCount(`feed:${feed.id}`)} />
                        <Button
                          aria-label={`Remover feed ${feed.title}`}
                          onPress={() => void deleteFeed(feed.id)}
                          className="hidden size-5 shrink-0 place-items-center rounded text-muted-foreground outline-none group-hover:grid hover:text-foreground"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TreeItemContent>
                    </TreeItem>
                  ))}
              </TreeItem>
            ))}

            {uncategorized.map((feed) => (
              <TreeItem key={feed.id} id={`feed:${feed.id}`} textValue={feed.title} className={rowClass}>
                <TreeItemContent>
                  <FeedIcon title={feed.title} iconData={feed.iconData} />
                  <span className="truncate">{feed.title}</span>
                  <Count value={unreadCount(`feed:${feed.id}`)} />
                  <Button
                    aria-label={`Remover feed ${feed.title}`}
                    onPress={() => void deleteFeed(feed.id)}
                    className="hidden size-5 shrink-0 place-items-center rounded text-muted-foreground outline-none group-hover:grid hover:text-foreground"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </TreeItemContent>
              </TreeItem>
            ))}
          </Tree>
        )}
      </div>

      <footer className="flex h-10 shrink-0 items-center justify-between border-t border-border px-2">
        <div className="flex items-center gap-0.5">
          <IconButton label="Configurações" shortcut={shortcutOf(keybinds, "settings")} onPress={onOpenSettings}>
            <Settings className="size-4" />
          </IconButton>
          <IconButton label="Paleta de comandos" shortcut={shortcutOf(keybinds, "command-palette")} onPress={onOpenPalette}>
            <Command className="size-4" />
          </IconButton>
        </div>
        <IconButton label="Atalhos de teclado" shortcut={shortcutOf(keybinds, "help")} onPress={onOpenHelp}>
          <HelpCircle className="size-4" />
        </IconButton>
      </footer>
    </div>
  );
}
