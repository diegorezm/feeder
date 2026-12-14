// Package feeds handles RSS/Atom fetching, feed auto-discovery,
// readability extraction, favicons, and OPML import/export.
package feeds

import (
	"bytes"
	"context"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/diegorezm/feeder/internal/db"
	"github.com/microcosm-cc/bluemonday"
	"github.com/mmcdole/gofeed"
	xhtml "golang.org/x/net/html"
)

const (
	defaultTimeout = 15 * time.Second
	maxSyncWorkers = 6
	userAgent      = "Feeder/1.0 (+https://github.com/diegorezm/feeder)"
)

type SyncSummary struct {
	TotalFeeds  int `json:"totalFeeds"`
	Succeeded   int `json:"succeeded"`
	Failed      int `json:"failed"`
	NewArticles int `json:"newArticles"`
}

type ParsedFeed struct {
	FeedURL      string
	SiteURL      string
	Title        string
	ETag         string
	LastModified string
	Articles     []db.Article
}

type Fetcher struct {
	client *http.Client
	ugc    *bluemonday.Policy
	strict *bluemonday.Policy
}

func NewFetcher(client *http.Client) *Fetcher {
	if client == nil {
		client = &http.Client{Timeout: defaultTimeout}
	}
	return &Fetcher{
		client: client,
		ugc:    bluemonday.UGCPolicy(),
		strict: bluemonday.StrictPolicy(),
	}
}

// DiscoverAndParse fetches rawURL, auto-discovers an RSS/Atom <link> if the
// response is HTML, and returns the parsed feed metadata and sanitized items.
func (f *Fetcher) DiscoverAndParse(ctx context.Context, rawURL string) (ParsedFeed, error) {
	u := normalizeURL(rawURL)
	body, respURL, etag, lastMod, status, err := f.doGet(ctx, u, "", "")
	if err != nil {
		return ParsedFeed{}, err
	}
	if status < 200 || status >= 300 {
		return ParsedFeed{}, fmt.Errorf("http %d", status)
	}

	parsed, err := gofeed.NewParser().Parse(bytes.NewReader(body))
	if err == nil {
		return f.toParsedFeed(respURL, etag, lastMod, parsed), nil
	}

	// Not a valid feed; try HTML <link rel="alternate"> auto-discovery.
	feedURL, ok := discoverFeedURL(bytes.NewReader(body), respURL)
	if !ok {
		return ParsedFeed{}, fmt.Errorf("parse feed: %w", err)
	}

	body, respURL, etag, lastMod, status, err = f.doGet(ctx, feedURL, "", "")
	if err != nil {
		return ParsedFeed{}, err
	}
	if status < 200 || status >= 300 {
		return ParsedFeed{}, fmt.Errorf("http %d", status)
	}

	parsed, err = gofeed.NewParser().Parse(bytes.NewReader(body))
	if err != nil {
		return ParsedFeed{}, fmt.Errorf("parse discovered feed: %w", err)
	}
	return f.toParsedFeed(respURL, etag, lastMod, parsed), nil
}

// SyncFeed fetches a single feed respecting ETag and Last-Modified headers,
// upserts new articles, and updates the feed's fetch state in store.
func (f *Fetcher) SyncFeed(ctx context.Context, store *db.Store, feed db.Feed) (int, error) {
	now := time.Now().UTC().Format(time.RFC3339)

	body, respURL, etag, lastMod, status, err := f.doGet(ctx, feed.FeedURL, feed.ETag, feed.LastModified)
	if err != nil {
		_ = store.UpdateFeedFetchState(feed.ID, feed.ETag, feed.LastModified, now, err.Error())
		return 0, err
	}
	if status == http.StatusNotModified {
		_ = store.UpdateFeedFetchState(feed.ID, feed.ETag, feed.LastModified, now, "")
		return 0, nil
	}
	if status < 200 || status >= 300 {
		msg := fmt.Sprintf("http %d", status)
		_ = store.UpdateFeedFetchState(feed.ID, feed.ETag, feed.LastModified, now, msg)
		return 0, fmt.Errorf("%s", msg)
	}

	parsed, err := gofeed.NewParser().Parse(bytes.NewReader(body))
	if err != nil {
		_ = store.UpdateFeedFetchState(feed.ID, feed.ETag, feed.LastModified, now, err.Error())
		return 0, fmt.Errorf("parse feed: %w", err)
	}

	pf := f.toParsedFeed(respURL, etag, lastMod, parsed)
	inserted, err := store.UpsertArticles(feed.ID, pf.Articles)
	if err != nil {
		_ = store.UpdateFeedFetchState(feed.ID, feed.ETag, feed.LastModified, now, err.Error())
		return 0, err
	}

	if feed.IconData == "" {
		iconTarget := feed.SiteURL
		if iconTarget == "" {
			iconTarget = pf.SiteURL
		}
		if iconTarget == "" {
			iconTarget = feed.FeedURL
		}
		if icon := f.FetchFavicon(ctx, iconTarget); icon != "" {
			_ = store.UpdateFeedIcon(feed.ID, icon)
		}
	}

	if err := store.UpdateFeedFetchState(feed.ID, etag, lastMod, now, ""); err != nil {
		return inserted, err
	}
	return inserted, nil
}

// SyncAll concurrently syncs all feeds in store with a bounded worker pool.
func (f *Fetcher) SyncAll(ctx context.Context, store *db.Store) (SyncSummary, error) {
	feedList, err := store.ListFeeds()
	if err != nil {
		return SyncSummary{}, err
	}

	summary := SyncSummary{TotalFeeds: len(feedList)}
	if len(feedList) == 0 {
		return summary, nil
	}

	sem := make(chan struct{}, maxSyncWorkers)
	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, feed := range feedList {
		wg.Add(1)
		go func(fd db.Feed) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			n, err := f.SyncFeed(ctx, store, fd)
			mu.Lock()
			if err != nil {
				summary.Failed++
			} else {
				summary.Succeeded++
				summary.NewArticles += n
			}
			mu.Unlock()
		}(feed)
	}

	wg.Wait()
	return summary, nil
}

func (f *Fetcher) doGet(ctx context.Context, rawURL, etag, lastMod string) (body []byte, finalURL, respETag, respLastMod string, status int, err error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, "", "", "", 0, fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("User-Agent", userAgent)
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	if lastMod != "" {
		req.Header.Set("If-Modified-Since", lastMod)
	}

	resp, err := f.client.Do(req)
	if err != nil {
		return nil, "", "", "", 0, err
	}
	defer resp.Body.Close()

	finalURL = rawURL
	if resp.Request != nil && resp.Request.URL != nil {
		finalURL = resp.Request.URL.String()
	}
	respETag = resp.Header.Get("ETag")
	respLastMod = resp.Header.Get("Last-Modified")

	if resp.StatusCode == http.StatusNotModified {
		return nil, finalURL, respETag, respLastMod, resp.StatusCode, nil
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, 10*1024*1024))
	if err != nil {
		return nil, finalURL, respETag, respLastMod, resp.StatusCode, err
	}
	return data, finalURL, respETag, respLastMod, resp.StatusCode, nil
}

func (f *Fetcher) toParsedFeed(feedURL, etag, lastMod string, gf *gofeed.Feed) ParsedFeed {
	articles := make([]db.Article, 0, len(gf.Items))
	for _, item := range gf.Items {
		articles = append(articles, f.convertItem(item))
	}
	title := strings.TrimSpace(gf.Title)
	if title == "" {
		title = feedURL
	}
	return ParsedFeed{
		FeedURL:      feedURL,
		SiteURL:      strings.TrimSpace(gf.Link),
		Title:        title,
		ETag:         etag,
		LastModified: lastMod,
		Articles:     articles,
	}
}

func (f *Fetcher) convertItem(item *gofeed.Item) db.Article {
	guid := strings.TrimSpace(item.GUID)
	if guid == "" {
		guid = strings.TrimSpace(item.Link)
	}
	if guid == "" {
		guid = strings.TrimSpace(item.Title)
	}

	rawContent := item.Content
	if rawContent == "" {
		rawContent = item.Description
	}
	content := f.ugc.Sanitize(rawContent)

	rawSummary := item.Description
	if rawSummary == "" {
		rawSummary = item.Content
	}
	summary := strings.TrimSpace(html.UnescapeString(f.strict.Sanitize(rawSummary)))

	var author string
	if item.Author != nil {
		author = strings.TrimSpace(item.Author.Name)
	}

	var image string
	if item.Image != nil {
		image = strings.TrimSpace(item.Image.URL)
	}
	if image == "" {
		for _, enc := range item.Enclosures {
			if strings.HasPrefix(enc.Type, "image/") && enc.URL != "" {
				image = enc.URL
				break
			}
		}
	}

	pub := time.Now().UTC()
	if item.PublishedParsed != nil {
		pub = item.PublishedParsed.UTC()
	} else if item.UpdatedParsed != nil {
		pub = item.UpdatedParsed.UTC()
	}

	return db.Article{
		GUID:        guid,
		Title:       strings.TrimSpace(item.Title),
		URL:         strings.TrimSpace(item.Link),
		Author:      author,
		Summary:     summary,
		Content:     content,
		Image:       image,
		PublishedAt: pub.Format(time.RFC3339),
	}
}

func discoverFeedURL(r io.Reader, baseURL string) (string, bool) {
	doc, err := xhtml.Parse(r)
	if err != nil {
		return "", false
	}
	base, err := url.Parse(baseURL)
	if err != nil {
		return "", false
	}

	var found string
	var walk func(*xhtml.Node)
	walk = func(n *xhtml.Node) {
		if found != "" {
			return
		}
		if n.Type == xhtml.ElementNode && n.Data == "link" {
			var rel, typ, href string
			for _, a := range n.Attr {
				switch strings.ToLower(a.Key) {
				case "rel":
					rel = strings.ToLower(a.Val)
				case "type":
					typ = strings.ToLower(strings.TrimSpace(a.Val))
				case "href":
					href = strings.TrimSpace(a.Val)
				}
			}
			if hasToken(rel, "alternate") && href != "" &&
				(typ == "application/rss+xml" || typ == "application/atom+xml") {
				if ref, err := url.Parse(href); err == nil {
					found = base.ResolveReference(ref).String()
					return
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(doc)
	return found, found != ""
}

func hasToken(attr, target string) bool {
	for _, tok := range strings.Fields(attr) {
		if tok == target {
			return true
		}
	}
	return false
}

func normalizeURL(raw string) string {
	s := strings.TrimSpace(raw)
	if s != "" && !strings.Contains(s, "://") {
		return "https://" + s
	}
	return s
}
