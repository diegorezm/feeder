package db

import (
	"path/filepath"
	"testing"
	"time"
)

func openTestStore(t *testing.T) *Store {
	t.Helper()
	path := filepath.Join(t.TempDir(), "nested", "feeder.db")
	s, err := Open(path)
	if err != nil {
		t.Fatalf("Open(%q): %v", path, err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func TestDataDirOverrides(t *testing.T) {
	t.Setenv("FEEDER_DATA_DIR", "/tmp/custom-feeder")
	t.Setenv("XDG_DATA_HOME", "/tmp/xdg-data")
	dir, err := DataDir()
	if err != nil {
		t.Fatalf("DataDir: %v", err)
	}
	if dir != "/tmp/custom-feeder" {
		t.Fatalf("got %q, want /tmp/custom-feeder", dir)
	}

	t.Setenv("FEEDER_DATA_DIR", "")
	dir, err = DataDir()
	if err != nil {
		t.Fatalf("DataDir: %v", err)
	}
	if dir != "/tmp/xdg-data/feeder" {
		t.Fatalf("got %q, want /tmp/xdg-data/feeder", dir)
	}

	p, err := DefaultPath()
	if err != nil {
		t.Fatalf("DefaultPath: %v", err)
	}
	if p != "/tmp/xdg-data/feeder/feeder.db" {
		t.Fatalf("got %q, want /tmp/xdg-data/feeder/feeder.db", p)
	}
}

func TestCategoriesAndFeeds(t *testing.T) {
	s := openTestStore(t)

	cats, err := s.ListCategories()
	if err != nil || cats == nil || len(cats) != 0 {
		t.Fatalf("initial ListCategories = %#v, err=%v", cats, err)
	}

	cat, err := s.CreateCategory("Tech")
	if err != nil {
		t.Fatalf("CreateCategory: %v", err)
	}
	if err := s.RenameCategory(cat.ID, "Technology"); err != nil {
		t.Fatalf("RenameCategory: %v", err)
	}

	found, ok, err := s.FindCategoryByTitle("technology")
	if err != nil || !ok || found.ID != cat.ID {
		t.Fatalf("FindCategoryByTitle = %+v, %v, %v", found, ok, err)
	}

	f, err := s.CreateFeed(Feed{
		CategoryID: cat.ID,
		Title:      "Example",
		FeedURL:    "https://example.com/feed.xml",
		SiteURL:    "https://example.com",
	})
	if err != nil {
		t.Fatalf("CreateFeed: %v", err)
	}

	// Duplicate feed_url should fail.
	if _, err := s.CreateFeed(Feed{Title: "Dup", FeedURL: "https://example.com/feed.xml"}); err == nil {
		t.Fatal("expected error on duplicate feed_url")
	}

	// Deleting category sets feed.category_id to NULL (empty string in Go).
	if err := s.DeleteCategory(cat.ID); err != nil {
		t.Fatalf("DeleteCategory: %v", err)
	}
	gotFeed, err := s.GetFeed(f.ID)
	if err != nil {
		t.Fatalf("GetFeed: %v", err)
	}
	if gotFeed.CategoryID != "" {
		t.Fatalf("expected empty CategoryID after category delete, got %q", gotFeed.CategoryID)
	}
}

func TestArticlesLifecycleAndCounts(t *testing.T) {
	s := openTestStore(t)

	cat, err := s.CreateCategory("News")
	if err != nil {
		t.Fatalf("CreateCategory: %v", err)
	}
	f1, err := s.CreateFeed(Feed{CategoryID: cat.ID, Title: "Feed 1", FeedURL: "https://one.test/rss"})
	if err != nil {
		t.Fatalf("CreateFeed 1: %v", err)
	}
	f2, err := s.CreateFeed(Feed{Title: "Feed 2", FeedURL: "https://two.test/rss"})
	if err != nil {
		t.Fatalf("CreateFeed 2: %v", err)
	}

	now := time.Now().UTC()
	yesterday := now.Add(-48 * time.Hour)

	inserted, err := s.UpsertArticles(f1.ID, []Article{
		{
			GUID:        "g1",
			Title:       "Go 1.27 Released",
			URL:         "https://one.test/1",
			Summary:     "New Go release notes",
			Content:     "<p>Hello</p>",
			PublishedAt: now.Format(time.RFC3339),
		},
		{
			GUID:        "g2",
			Title:       "Older Post",
			URL:         "https://one.test/2",
			Summary:     "Yesterday news",
			PublishedAt: yesterday.Format(time.RFC3339),
		},
	})
	if err != nil || inserted != 2 {
		t.Fatalf("UpsertArticles f1 = %d, %v", inserted, err)
	}

	// Re-inserting same GUIDs should insert 0.
	inserted, err = s.UpsertArticles(f1.ID, []Article{
		{GUID: "g1", Title: "Dup", URL: "https://one.test/1", PublishedAt: now.Format(time.RFC3339)},
	})
	if err != nil || inserted != 0 {
		t.Fatalf("UpsertArticles dedup = %d, %v", inserted, err)
	}

	if _, err := s.UpsertArticles(f2.ID, []Article{
		{GUID: "g3", Title: "SQLite Tips", URL: "https://two.test/1", Summary: "WAL mode", PublishedAt: now.Format(time.RFC3339)},
	}); err != nil {
		t.Fatalf("UpsertArticles f2: %v", err)
	}

	counts, err := s.UnreadCounts()
	if err != nil {
		t.Fatalf("UnreadCounts: %v", err)
	}
	if counts["all"] != 3 || counts["today"] != 2 || counts["cat:"+cat.ID] != 2 || counts["feed:"+f1.ID] != 2 || counts["feed:"+f2.ID] != 1 {
		t.Fatalf("unexpected UnreadCounts: %+v", counts)
	}

	// Filter by category + search query.
	list, err := s.ListArticles("cat:"+cat.ID, "unread", "release", 50, 0)
	if err != nil || len(list) != 1 || list[0].GUID != "g1" {
		t.Fatalf("ListArticles query = %+v, err=%v", list, err)
	}

	// Star and read.
	if err := s.SetStarred(list[0].ID, true); err != nil {
		t.Fatalf("SetStarred: %v", err)
	}
	if err := s.SetRead(list[0].ID, true); err != nil {
		t.Fatalf("SetRead: %v", err)
	}
	if err := s.SaveFullContent(list[0].ID, "<p>Full</p>"); err != nil {
		t.Fatalf("SaveFullContent: %v", err)
	}

	starred, err := s.ListArticles("all", "starred", "", 50, 0)
	if err != nil || len(starred) != 1 || !starred[0].Read || starred[0].FullContent != "<p>Full</p>" {
		t.Fatalf("starred ListArticles = %+v, err=%v", starred, err)
	}

	// MarkAllRead on feed 1.
	if err := s.MarkAllRead("feed:" + f1.ID); err != nil {
		t.Fatalf("MarkAllRead: %v", err)
	}
	counts, err = s.UnreadCounts()
	if err != nil {
		t.Fatalf("UnreadCounts after MarkAllRead: %v", err)
	}
	if counts["feed:"+f1.ID] != 0 || counts["all"] != 1 {
		t.Fatalf("unexpected counts after MarkAllRead: %+v", counts)
	}

	// Deleting feed cascades to its articles.
	if err := s.DeleteFeed(f2.ID); err != nil {
		t.Fatalf("DeleteFeed: %v", err)
	}
	remaining, err := s.ListArticles("feed:"+f2.ID, "all", "", 50, 0)
	if err != nil || remaining == nil || len(remaining) != 0 {
		t.Fatalf("expected empty slice after feed delete, got %#v, err=%v", remaining, err)
	}
}
