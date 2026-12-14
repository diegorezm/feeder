package services

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/diegorezm/feeder/internal/db"
	"github.com/diegorezm/feeder/internal/feeds"
)

type OPMLImportResult struct {
	Imported int      `json:"imported"`
	Skipped  int      `json:"skipped"`
	Errors   []string `json:"errors"`
}

// FeedService exposes Feeder's RSS/Atom engine to the Wails frontend.
type FeedService struct {
	store    *db.Store
	fetcher  *feeds.Fetcher
	onUpdate func()
}

func NewFeedService(store *db.Store, onUpdate func()) *FeedService {
	return &FeedService{
		store:    store,
		fetcher:  feeds.NewFetcher(nil),
		onUpdate: onUpdate,
	}
}

// SetHTTPClient overrides the HTTP client used for feed fetching (useful in tests).
func (s *FeedService) SetHTTPClient(client *http.Client) {
	s.fetcher = feeds.NewFetcher(client)
}

func (s *FeedService) notify() {
	if s.onUpdate != nil {
		s.onUpdate()
	}
}

func (s *FeedService) ListCategories() ([]db.Category, error) {
	return s.store.ListCategories()
}

func (s *FeedService) CreateCategory(title string) (db.Category, error) {
	title = strings.TrimSpace(title)
	if title == "" {
		return db.Category{}, fmt.Errorf("category title is required")
	}
	c, err := s.store.CreateCategory(title)
	if err != nil {
		return db.Category{}, err
	}
	s.notify()
	return c, nil
}

func (s *FeedService) RenameCategory(id, title string) error {
	title = strings.TrimSpace(title)
	if title == "" {
		return fmt.Errorf("category title is required")
	}
	if err := s.store.RenameCategory(id, title); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) DeleteCategory(id string) error {
	if err := s.store.DeleteCategory(id); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) ListFeeds() ([]db.Feed, error) {
	return s.store.ListFeeds()
}

func (s *FeedService) AddFeed(rawURL, categoryID string) (db.Feed, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pf, err := s.fetcher.DiscoverAndParse(ctx, rawURL)
	if err != nil {
		return db.Feed{}, err
	}

	iconTarget := pf.SiteURL
	if iconTarget == "" {
		iconTarget = pf.FeedURL
	}
	iconData := s.fetcher.FetchFavicon(ctx, iconTarget)

	feed, err := s.store.CreateFeed(db.Feed{
		CategoryID:    categoryID,
		Title:         pf.Title,
		FeedURL:       pf.FeedURL,
		SiteURL:       pf.SiteURL,
		IconData:      iconData,
		ETag:          pf.ETag,
		LastModified:  pf.LastModified,
		LastFetchedAt: time.Now().UTC().Format(time.RFC3339),
	})
	if err != nil {
		return db.Feed{}, err
	}

	if _, err := s.store.UpsertArticles(feed.ID, pf.Articles); err != nil {
		return feed, err
	}
	s.notify()
	return feed, nil
}

func (s *FeedService) UpdateFeed(id, title, categoryID string) error {
	title = strings.TrimSpace(title)
	if title == "" {
		return fmt.Errorf("feed title is required")
	}
	if err := s.store.UpdateFeed(id, title, categoryID); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) DeleteFeed(id string) error {
	if err := s.store.DeleteFeed(id); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) ListArticles(source, filter, query string, limit, offset int) ([]db.Article, error) {
	return s.store.ListArticles(source, filter, query, limit, offset)
}

func (s *FeedService) UnreadCounts() (map[string]int, error) {
	return s.store.UnreadCounts()
}

func (s *FeedService) SetRead(id string, read bool) error {
	if err := s.store.SetRead(id, read); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) SetStarred(id string, starred bool) error {
	if err := s.store.SetStarred(id, starred); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) MarkAllRead(source string) error {
	if err := s.store.MarkAllRead(source); err != nil {
		return err
	}
	s.notify()
	return nil
}

func (s *FeedService) FetchFullContent(articleID string) (string, error) {
	art, err := s.store.GetArticle(articleID)
	if err != nil {
		return "", err
	}
	if art.FullContent != "" {
		return art.FullContent, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	html, err := s.fetcher.FetchFullContent(ctx, art.URL)
	if err != nil {
		return "", err
	}
	if err := s.store.SaveFullContent(articleID, html); err != nil {
		return "", err
	}
	return html, nil
}

func (s *FeedService) SyncAll() (feeds.SyncSummary, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()

	sum, err := s.fetcher.SyncAll(ctx, s.store)
	if err != nil {
		return feeds.SyncSummary{}, err
	}
	s.notify()
	return sum, nil
}

func (s *FeedService) SyncFeed(id string) error {
	feed, err := s.store.GetFeed(id)
	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	_, err = s.fetcher.SyncFeed(ctx, s.store, feed)
	s.notify()
	return err
}

func (s *FeedService) ImportOPML(xmlContent string) (OPMLImportResult, error) {
	entries, err := feeds.ParseOPML(xmlContent)
	if err != nil {
		return OPMLImportResult{Errors: []string{}}, err
	}

	existing, err := s.store.ListFeeds()
	if err != nil {
		return OPMLImportResult{Errors: []string{}}, err
	}
	seenURLs := make(map[string]bool, len(existing))
	for _, f := range existing {
		seenURLs[f.FeedURL] = true
	}

	res := OPMLImportResult{Errors: []string{}}
	for _, e := range entries {
		if seenURLs[e.FeedURL] {
			res.Skipped++
			continue
		}

		var catID string
		if e.Category != "" {
			cat, ok, err := s.store.FindCategoryByTitle(e.Category)
			if err != nil {
				res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", e.FeedURL, err))
				continue
			}
			if !ok {
				cat, err = s.store.CreateCategory(e.Category)
				if err != nil {
					res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", e.FeedURL, err))
					continue
				}
			}
			catID = cat.ID
		}

		title := e.Title
		if title == "" {
			title = e.FeedURL
		}
		if _, err := s.store.CreateFeed(db.Feed{
			CategoryID: catID,
			Title:      title,
			FeedURL:    e.FeedURL,
			SiteURL:    e.SiteURL,
		}); err != nil {
			res.Errors = append(res.Errors, fmt.Sprintf("%s: %v", e.FeedURL, err))
			continue
		}
		seenURLs[e.FeedURL] = true
		res.Imported++
	}

	if res.Imported > 0 {
		s.notify()
	}
	return res, nil
}

func (s *FeedService) ExportOPML() (string, error) {
	cats, err := s.store.ListCategories()
	if err != nil {
		return "", err
	}
	feedList, err := s.store.ListFeeds()
	if err != nil {
		return "", err
	}
	return feeds.ExportOPML(cats, feedList)
}
