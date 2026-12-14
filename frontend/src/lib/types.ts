// Frontend domain types. They mirror what the Go feed service is expected to
// return; swap the sample data for bindings once the backend exists.

export interface Category {
  id: string;
  title: string;
}

export interface Feed {
  id: string;
  title: string;
  categoryId: string;
  siteUrl: string;
}

export interface Article {
  id: string;
  feedId: string;
  title: string;
  url: string;
  author?: string;
  summary: string;
  /** Sanitized HTML (the backend must run it through bluemonday). */
  content: string;
  image?: string;
  publishedAt: string; // ISO 8601
  read: boolean;
  starred: boolean;
}

/** What the article list is showing: a smart view, a category or a feed. */
export type Source = "all" | "today" | `cat:${string}` | `feed:${string}`;

export type ListFilter = "all" | "unread" | "starred";
