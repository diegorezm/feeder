package feeds

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/diegorezm/feeder/internal/db"
)

const sampleRSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Test Blog</title>
    <link>http://example.test</link>
    <item>
      <guid>item-1</guid>
      <title>First Post</title>
      <link>http://example.test/post-1</link>
      <description><![CDATA[<p>Hello <b>world</b></p><script>alert(1)</script>]]></description>
    </item>
  </channel>
</rss>`

func openTestDB(t *testing.T) *db.Store {
	t.Helper()
	s, err := db.Open(filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func TestDiscoverAndParseAndSanitize(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/":
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte(`<html><head><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head><body>hi</body></html>`))
		case "/feed.xml":
			w.Header().Set("Content-Type", "application/rss+xml")
			w.Header().Set("ETag", `"v1"`)
			_, _ = w.Write([]byte(sampleRSS))
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	f := NewFetcher(srv.Client())
	pf, err := f.DiscoverAndParse(context.Background(), srv.URL)
	if err != nil {
		t.Fatalf("DiscoverAndParse: %v", err)
	}
	if pf.FeedURL != srv.URL+"/feed.xml" {
		t.Fatalf("FeedURL = %q, want %q", pf.FeedURL, srv.URL+"/feed.xml")
	}
	if pf.Title != "Test Blog" || pf.ETag != `"v1"` {
		t.Fatalf("unexpected ParsedFeed metadata: %+v", pf)
	}
	if len(pf.Articles) != 1 {
		t.Fatalf("len(Articles) = %d, want 1", len(pf.Articles))
	}
	art := pf.Articles[0]
	if strings.Contains(art.Content, "<script") {
		t.Fatalf("Content was not sanitized: %q", art.Content)
	}
	if art.Summary != "Hello world" {
		t.Fatalf("Summary = %q, want %q", art.Summary, "Hello world")
	}
}

func TestSyncAllAndETag304(t *testing.T) {
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/ok.xml":
			hits.Add(1)
			if r.Header.Get("If-None-Match") == `"etag-1"` {
				w.WriteHeader(http.StatusNotModified)
				return
			}
			w.Header().Set("ETag", `"etag-1"`)
			_, _ = w.Write([]byte(sampleRSS))
		case "/bad.xml":
			w.WriteHeader(http.StatusInternalServerError)
		}
	}))
	defer srv.Close()

	store := openTestDB(t)
	okFeed, err := store.CreateFeed(db.Feed{Title: "OK", FeedURL: srv.URL + "/ok.xml"})
	if err != nil {
		t.Fatalf("CreateFeed ok: %v", err)
	}
	badFeed, err := store.CreateFeed(db.Feed{Title: "Bad", FeedURL: srv.URL + "/bad.xml"})
	if err != nil {
		t.Fatalf("CreateFeed bad: %v", err)
	}

	f := NewFetcher(srv.Client())
	sum, err := f.SyncAll(context.Background(), store)
	if err != nil {
		t.Fatalf("SyncAll: %v", err)
	}
	if sum.TotalFeeds != 2 || sum.Succeeded != 1 || sum.Failed != 1 || sum.NewArticles != 1 {
		t.Fatalf("unexpected first SyncSummary: %+v", sum)
	}

	gotBad, _ := store.GetFeed(badFeed.ID)
	if gotBad.LastError == "" {
		t.Fatal("expected LastError on failed feed")
	}

	// Second sync of okFeed should hit 304 Not Modified and insert 0 new articles.
	gotOK, _ := store.GetFeed(okFeed.ID)
	n, err := f.SyncFeed(context.Background(), store, gotOK)
	if err != nil || n != 0 {
		t.Fatalf("second SyncFeed = %d, %v", n, err)
	}
	if hits.Load() != 2 {
		t.Fatalf("expected 2 requests to ok.xml, got %d", hits.Load())
	}
}

func TestFetchFullContent(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html")
		_, _ = w.Write([]byte(`<!doctype html><html><head><title>Article</title></head><body>
			<nav>Menu</nav>
			<article><h1>Readable Title</h1><p>Main paragraph with enough text to be extracted cleanly by readability.</p><script>evil()</script></article>
			<footer>Footer</footer>
		</body></html>`))
	}))
	defer srv.Close()

	f := NewFetcher(srv.Client())
	htmlOut, err := f.FetchFullContent(context.Background(), srv.URL+"/post")
	if err != nil {
		t.Fatalf("FetchFullContent: %v", err)
	}
	if !strings.Contains(htmlOut, "Main paragraph") || strings.Contains(htmlOut, "<script") {
		t.Fatalf("unexpected readability output: %q", htmlOut)
	}
}

func TestFetchFavicon(t *testing.T) {
	// 1x1 transparent PNG (67 bytes)
	tinyPNG := []byte{
		0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
		0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
		0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
		0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
		0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
		0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
	}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/ok":
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte(`<html><head><link rel="icon" href="/icon.png"></head></html>`))
		case "/icon.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(tinyPNG)
		case "/big":
			w.Header().Set("Content-Type", "text/html")
			_, _ = w.Write([]byte(`<html><head><link rel="icon" href="/big.png"></head></html>`))
		case "/big.png":
			w.Header().Set("Content-Type", "image/png")
			_, _ = w.Write(bytes.Repeat([]byte{0x01}, maxFaviconBytes+100))
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()

	f := NewFetcher(srv.Client())
	got := f.FetchFavicon(context.Background(), srv.URL+"/ok")
	if !strings.HasPrefix(got, "data:image/png;base64,") {
		t.Fatalf("FetchFavicon ok = %q", got)
	}
	if big := f.FetchFavicon(context.Background(), srv.URL+"/big"); big != "" {
		t.Fatalf("expected empty string for oversized icon, got len=%d", len(big))
	}
}

func TestOPMLRoundTrip(t *testing.T) {
	cats := []db.Category{{ID: "c1", Title: "Tech"}}
	feeds := []db.Feed{
		{ID: "f1", CategoryID: "c1", Title: "Go Blog", FeedURL: "https://go.dev/blog/feed.atom", SiteURL: "https://go.dev/blog"},
		{ID: "f2", Title: "Uncat", FeedURL: "https://uncat.test/rss", SiteURL: "https://uncat.test"},
	}

	xmlOut, err := ExportOPML(cats, feeds)
	if err != nil {
		t.Fatalf("ExportOPML: %v", err)
	}
	parsed, err := ParseOPML(xmlOut)
	if err != nil {
		t.Fatalf("ParseOPML: %v", err)
	}
	if len(parsed) != 2 {
		t.Fatalf("len(parsed) = %d, want 2", len(parsed))
	}
	if parsed[0].Category != "Tech" || parsed[0].FeedURL != "https://go.dev/blog/feed.atom" {
		t.Fatalf("unexpected first OPMLFeed: %+v", parsed[0])
	}
	if parsed[1].Category != "" || parsed[1].FeedURL != "https://uncat.test/rss" {
		t.Fatalf("unexpected second OPMLFeed: %+v", parsed[1])
	}
}

func TestParseOPMLCategoryAttribute(t *testing.T) {
	raw := `<?xml version="1.0"?>
<opml version="2.0">
  <body>
    <outline type="rss" xmlUrl="https://example.com/rss" htmlUrl="https://example.com" title="IPEA" category="brasil,dados"/>
  </body>
</opml>`
	parsed, err := ParseOPML(raw)
	if err != nil {
		t.Fatalf("ParseOPML: %v", err)
	}
	if len(parsed) != 1 || parsed[0].Category != "brasil" || parsed[0].Title != "IPEA" {
		t.Fatalf("unexpected parsed OPML2 feed: %+v", parsed)
	}
}
