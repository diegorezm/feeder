export interface Category {
  id: string;
  title: string;
  createdAt?: string;
}

export interface Feed {
  id: string;
  categoryId: string;
  title: string;
  feedUrl?: string;
  siteUrl: string;
  iconData?: string;
  lastError?: string;
}

export interface Article {
  id: string;
  feedId: string;
  title: string;
  url: string;
  author?: string;
  summary: string;
  content: string;
  fullContent?: string;
  image?: string;
  publishedAt: string; // ISO 8601
  read: boolean;
  starred: boolean;
}

/** What the article list is showing: a smart view, a category or a feed. */
export type Source = "all" | "today" | `cat:${string}` | `feed:${string}`;

export type ListFilter = "all" | "unread" | "starred";
