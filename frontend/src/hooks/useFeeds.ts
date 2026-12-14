import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Events } from "@wailsio/runtime";
import { useEffect, useState } from "react";
import { FeedService } from "@bindings/github.com/diegorezm/feeder/internal/services";
import type { Article, Category, Feed, ListFilter, Source } from "@/lib/types";

const EMPTY_CATEGORIES: Category[] = [];
const EMPTY_FEEDS: Feed[] = [];
const EMPTY_ARTICLES: Article[] = [];
const EMPTY_COUNTS: Record<string, number | undefined> = {};

export function useFeeds() {
  const qc = useQueryClient();
  const [source, setSource] = useState<Source>("all");
  const [filter, setFilter] = useState<ListFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Keeps the open article visible in the reader even if marking it read hides
  // it from the "unread" filter.
  const [selectedCache, setSelectedCache] = useState<Article | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ["categories"] });
    void qc.invalidateQueries({ queryKey: ["feeds"] });
    void qc.invalidateQueries({ queryKey: ["articles"] });
    void qc.invalidateQueries({ queryKey: ["unreadCounts"] });
  };

  useEffect(() => {
    const off = Events.On("feeds:updated", () => invalidateAll());
    return () => off();
  }, [qc]);

  const { data: categories = EMPTY_CATEGORIES } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await FeedService.ListCategories()) ?? [],
  });

  const { data: feeds = EMPTY_FEEDS } = useQuery({
    queryKey: ["feeds"],
    queryFn: async () => (await FeedService.ListFeeds()) ?? [],
  });

  const { data: counts = EMPTY_COUNTS } = useQuery({
    queryKey: ["unreadCounts"],
    queryFn: async () => (await FeedService.UnreadCounts()) ?? {},
  });

  const { data: articles = EMPTY_ARTICLES } = useQuery({
    queryKey: ["articles", source, filter, query],
    queryFn: async () => (await FeedService.ListArticles(source, filter, query, 500, 0)) ?? [],
  });

  const feedById = new Map(feeds.map((f) => [f.id, f]));
  const feedOf = (a: Article) => feedById.get(a.feedId);

  const sourceTitle = (s: Source) => {
    if (s === "all") return "Todos os artigos";
    if (s === "today") return "Hoje";
    if (s.startsWith("feed:")) return feedById.get(s.slice(5))?.title ?? "";
    return categories.find((c) => c.id === s.slice(4))?.title ?? "";
  };

  const sourceOrder: Source[] = [
    "all",
    "today",
    ...categories.flatMap((c) => [
      `cat:${c.id}` as Source,
      ...feeds.filter((f) => f.categoryId === c.id).map((f) => `feed:${f.id}` as Source),
    ]),
    ...feeds.filter((f) => !f.categoryId).map((f) => `feed:${f.id}` as Source),
  ];

  const selected =
    articles.find((a) => a.id === selectedId) ??
    (selectedCache && selectedCache.id === selectedId ? selectedCache : null);

  const unreadCount = (s: Source) => counts[s] ?? 0;

  const select = (id: string | null) => {
    setSelectedId(id);
    if (!id) {
      setSelectedCache(null);
      return;
    }
    const found = articles.find((a) => a.id === id);
    if (found) {
      setSelectedCache({ ...found, read: true });
      if (!found.read) {
        void FeedService.SetRead(id, true).then(invalidateAll);
      }
    }
  };

  const step = (delta: 1 | -1) => {
    if (articles.length === 0) return;
    const i = articles.findIndex((a) => a.id === selectedId);
    const next = i === -1 ? (delta === 1 ? 0 : articles.length - 1) : i + delta;
    if (next >= 0 && next < articles.length) select(articles[next].id);
  };

  const stepSource = (delta: 1 | -1) => {
    const i = sourceOrder.indexOf(source);
    const next = sourceOrder[i + delta];
    if (next) setSource(next);
  };

  const toggleRead = (id: string) => {
    const target = articles.find((a) => a.id === id) ?? (selectedCache?.id === id ? selectedCache : null);
    if (!target) return;
    const nextRead = !target.read;
    if (selectedCache?.id === id) setSelectedCache({ ...selectedCache, read: nextRead });
    void FeedService.SetRead(id, nextRead).then(invalidateAll);
  };

  const toggleStar = (id: string) => {
    const target = articles.find((a) => a.id === id) ?? (selectedCache?.id === id ? selectedCache : null);
    if (!target) return;
    const nextStarred = !target.starred;
    if (selectedCache?.id === id) setSelectedCache({ ...selectedCache, starred: nextStarred });
    void FeedService.SetStarred(id, nextStarred).then(invalidateAll);
  };

  const markAllRead = () => {
    if (selectedCache) setSelectedCache({ ...selectedCache, read: true });
    void FeedService.MarkAllRead(source).then(invalidateAll);
  };

  const syncAll = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await FeedService.SyncAll();
      invalidateAll();
    } finally {
      setIsSyncing(false);
    }
  };

  const addFeed = async (url: string, categoryId: string) => {
    const feed = await FeedService.AddFeed(url, categoryId);
    invalidateAll();
    setSource(`feed:${feed.id}`);
  };

  const deleteFeed = async (id: string) => {
    await FeedService.DeleteFeed(id);
    if (source === `feed:${id}`) setSource("all");
    invalidateAll();
  };

  const createCategory = async (title: string): Promise<Category> => {
    const cat = await FeedService.CreateCategory(title);
    invalidateAll();
    return cat;
  };

  const deleteCategory = async (id: string) => {
    await FeedService.DeleteCategory(id);
    if (source === `cat:${id}`) setSource("all");
    invalidateAll();
  };

  const importOPML = async (xml: string) => {
    const res = await FeedService.ImportOPML(xml);
    invalidateAll();
    // Kick off a background sync right after import so articles populate.
    if (res.imported > 0) void syncAll();
    return { added: res.imported, skipped: res.skipped };
  };

  const exportOPML = () => FeedService.ExportOPML();

  const fetchFullContent = async (articleId: string) => {
    const html = await FeedService.FetchFullContent(articleId);
    qc.setQueriesData<Article[]>({ queryKey: ["articles"] }, (old) =>
      old?.map((a) => (a.id === articleId ? { ...a, fullContent: html } : a)),
    );
    if (selectedCache?.id === articleId) {
      setSelectedCache({ ...selectedCache, fullContent: html });
    }
    return html;
  };

  return {
    categories,
    feeds,
    articles,
    selected,
    source,
    filter,
    query,
    isSyncing,
    setSource,
    setFilter,
    setQuery,
    select,
    feedOf,
    sourceTitle,
    unreadCount,
    nextArticle: () => step(1),
    prevArticle: () => step(-1),
    firstArticle: () => articles.length > 0 && select(articles[0].id),
    lastArticle: () => articles.length > 0 && select(articles[articles.length - 1].id),
    nextSource: () => stepSource(1),
    prevSource: () => stepSource(-1),
    toggleRead,
    toggleStar,
    markAllRead,
    syncAll,
    addFeed,
    deleteFeed,
    createCategory,
    deleteCategory,
    importOPML,
    exportOPML,
    fetchFullContent,
  };
}

export type FeedsState = ReturnType<typeof useFeeds>;
