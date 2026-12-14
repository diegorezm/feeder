import { useState } from "react";
import { articles as sampleArticles, categories, feeds } from "@/data/sample";
import type { Article, ListFilter, Source } from "@/lib/types";

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

const feedById = new Map(feeds.map((f) => [f.id, f]));

function inSource(a: Article, source: Source) {
  if (source === "all") return true;
  if (source === "today") return isToday(a.publishedAt);
  if (source.startsWith("feed:")) return a.feedId === source.slice(5);
  return feedById.get(a.feedId)?.categoryId === source.slice(4);
}

/** Flat order used by next/prev-feed keybinds (matches the sidebar order). */
export const sourceOrder: Source[] = [
  "all",
  "today",
  ...categories.flatMap((c) => [
    `cat:${c.id}` as Source,
    ...feeds.filter((f) => f.categoryId === c.id).map((f) => `feed:${f.id}` as Source),
  ]),
];

export function sourceTitle(source: Source) {
  if (source === "all") return "Todos os artigos";
  if (source === "today") return "Hoje";
  if (source.startsWith("feed:")) return feedById.get(source.slice(5))?.title ?? "";
  return categories.find((c) => c.id === source.slice(4))?.title ?? "";
}

export function feedOf(article: Article) {
  return feedById.get(article.feedId);
}

/** Local state for now; becomes TanStack Query + Go bindings later. */
export function useFeeds() {
  const [articles, setArticles] = useState(sampleArticles);
  const [source, setSource] = useState<Source>("all");
  const [filter, setFilter] = useState<ListFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const visible = articles
    .filter((a) => inSource(a, source))
    .filter((a) => (filter === "unread" ? !a.read || a.id === selectedId : filter === "starred" ? a.starred : true))
    .filter((a) => !q || a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const unreadCount = (s: Source) => articles.filter((a) => !a.read && inSource(a, s)).length;
  const selected = articles.find((a) => a.id === selectedId) ?? null;

  const update = (id: string, patch: Partial<Article>) =>
    setArticles((list) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  const select = (id: string | null) => {
    setSelectedId(id);
    if (id) update(id, { read: true });
  };

  const step = (delta: 1 | -1) => {
    if (visible.length === 0) return;
    const i = visible.findIndex((a) => a.id === selectedId);
    const next = i === -1 ? (delta === 1 ? 0 : visible.length - 1) : i + delta;
    if (next >= 0 && next < visible.length) select(visible[next].id);
  };

  const stepSource = (delta: 1 | -1) => {
    const i = sourceOrder.indexOf(source);
    const next = sourceOrder[i + delta];
    if (next) setSource(next);
  };

  return {
    articles: visible,
    selected,
    source,
    filter,
    query,
    setSource,
    setFilter,
    setQuery,
    select,
    unreadCount,
    nextArticle: () => step(1),
    prevArticle: () => step(-1),
    nextSource: () => stepSource(1),
    prevSource: () => stepSource(-1),
    toggleRead: (id: string) => update(id, { read: !articles.find((a) => a.id === id)?.read }),
    toggleStar: (id: string) => update(id, { starred: !articles.find((a) => a.id === id)?.starred }),
    markAllRead: () => {
      const ids = new Set(visible.map((a) => a.id));
      setArticles((list) => list.map((a) => (ids.has(a.id) ? { ...a, read: true } : a)));
    },
  };
}

export type FeedsState = ReturnType<typeof useFeeds>;
