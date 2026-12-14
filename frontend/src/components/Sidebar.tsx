import { CalendarDays, ChevronRight, Inbox, PanelLeftClose, Plus, RefreshCw, Rss } from "lucide-react";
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
import { categories, feeds } from "@/data/sample";
import type { FeedsState } from "@/hooks/useFeeds";
import type { Source } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Count, FeedIcon, IconButton, PaneHeader, shortcutOf } from "./ui";

const rowClass = ({ isSelected, isFocusVisible }: { isSelected: boolean; isFocusVisible: boolean }) =>
  cn(
    "flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-sm outline-none",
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
}

export function Sidebar({ feedsState, keybinds, onCollapse }: SidebarProps) {
  const { source, setSource, unreadCount } = feedsState;
  const select = (keys: Selection) => {
    const key = onlyKey(keys);
    if (key !== undefined) setSource(String(key) as Source);
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <PaneHeader>
        <Rss className="ml-1.5 size-4 text-primary" />
        <span className="ml-1 text-sm font-semibold">Feeder</span>
        <div className="ml-auto flex">
          <IconButton label="Atualizar" shortcut={shortcutOf(keybinds, "refresh")}>
            <RefreshCw className="size-4" />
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
          <IconButton label="Adicionar feed" className="ml-auto size-7">
            <Plus className="size-4" />
          </IconButton>
        </div>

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
                      <FeedIcon title={feed.title} />
                      <span className="truncate">{feed.title}</span>
                      <Count value={unreadCount(`feed:${feed.id}`)} />
                    </TreeItemContent>
                  </TreeItem>
                ))}
            </TreeItem>
          ))}
        </Tree>
      </div>
    </div>
  );
}
