package services

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/diegorezm/feeder/internal/db"
)

func TestFeedServiceWorkflow(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/feed.xml":
			w.Header().Set("Content-Type", "application/rss+xml")
			_, _ = w.Write([]byte(`<?xml version="1.0"?><rss version="2.0"><channel><title>Srv Feed</title><link>` + "http://" + r.Host + `</link><item><guid>1</guid><title>Post 1</title><link>` + "http://" + r.Host + `/post/1</link><description>Summary 1</description></item></channel></rss>`))
		case "/post/1":
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte(`<html><body><article><h1>Post 1</h1><p>Full body content for readability extraction test.</p></article></body></html>`))
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	store, err := db.Open(filepath.Join(t.TempDir(), "feeder.db"))
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })

	var updates int
	svc := NewFeedService(store, func() { updates++ })
	svc.setHTTPClient(srv.Client())

	cat, err := svc.CreateCategory("Dev")
	if err != nil {
		t.Fatalf("CreateCategory: %v", err)
	}

	feed, err := svc.AddFeed(srv.URL+"/feed.xml", cat.ID)
	if err != nil {
		t.Fatalf("AddFeed: %v", err)
	}
	if feed.Title != "Srv Feed" || feed.CategoryID != cat.ID {
		t.Fatalf("unexpected feed: %+v", feed)
	}

	articles, err := svc.ListArticles("all", "unread", "", 50, 0)
	if err != nil || len(articles) != 1 {
		t.Fatalf("ListArticles = %+v, err=%v", articles, err)
	}

	full, err := svc.FetchFullContent(articles[0].ID)
	if err != nil || !strings.Contains(full, "Full body content") {
		t.Fatalf("FetchFullContent = %q, err=%v", full, err)
	}

	// Second call should hit DB cache.
	cached, err := svc.FetchFullContent(articles[0].ID)
	if err != nil || cached != full {
		t.Fatalf("cached FetchFullContent = %q, err=%v", cached, err)
	}

	// OPML export + re-import should skip existing feed.
	opml, err := svc.ExportOPML()
	if err != nil {
		t.Fatalf("ExportOPML: %v", err)
	}
	res, err := svc.ImportOPML(opml)
	if err != nil || res.Skipped != 1 || res.Imported != 0 || res.Errors == nil {
		t.Fatalf("ImportOPML = %+v, err=%v", res, err)
	}

	if updates == 0 {
		t.Fatal("expected onUpdate callback to be invoked")
	}
}
