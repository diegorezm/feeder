package db

import (
	"database/sql"
	"fmt"
)

func (s *Store) ListFeeds() ([]Feed, error) {
	rows, err := s.db.Query(`
		SELECT id, category_id, title, feed_url, site_url, icon_data, etag, last_modified, last_fetched_at, last_error
		FROM feeds
		ORDER BY title COLLATE NOCASE ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("list feeds: %w", err)
	}
	defer rows.Close()

	feeds := []Feed{}
	for rows.Next() {
		f, err := scanFeed(rows)
		if err != nil {
			return nil, fmt.Errorf("scan feed: %w", err)
		}
		feeds = append(feeds, f)
	}
	return feeds, rows.Err()
}

func (s *Store) GetFeed(id string) (Feed, error) {
	row := s.db.QueryRow(`
		SELECT id, category_id, title, feed_url, site_url, icon_data, etag, last_modified, last_fetched_at, last_error
		FROM feeds
		WHERE id = ?
	`, id)
	f, err := scanFeed(row)
	if err != nil {
		return Feed{}, fmt.Errorf("get feed: %w", err)
	}
	return f, nil
}

func (s *Store) CreateFeed(f Feed) (Feed, error) {
	if f.ID == "" {
		f.ID = newID()
	}
	_, err := s.db.Exec(`
		INSERT INTO feeds (id, category_id, title, feed_url, site_url, icon_data, etag, last_modified, last_fetched_at, last_error)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, f.ID, nullStr(f.CategoryID), f.Title, f.FeedURL, f.SiteURL, f.IconData, f.ETag, f.LastModified, f.LastFetchedAt, f.LastError)
	if err != nil {
		return Feed{}, fmt.Errorf("create feed: %w", err)
	}
	return f, nil
}

func (s *Store) UpdateFeed(id, title, categoryID string) error {
	res, err := s.db.Exec(
		`UPDATE feeds SET title = ?, category_id = ? WHERE id = ?`,
		title, nullStr(categoryID), id,
	)
	if err != nil {
		return fmt.Errorf("update feed: %w", err)
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return sql.ErrNoRows
	}
	return nil
}

func (s *Store) UpdateFeedFetchState(id, etag, lastModified, lastFetchedAt, lastError string) error {
	_, err := s.db.Exec(`
		UPDATE feeds
		SET etag = ?, last_modified = ?, last_fetched_at = ?, last_error = ?
		WHERE id = ?
	`, etag, lastModified, lastFetchedAt, lastError, id)
	if err != nil {
		return fmt.Errorf("update feed fetch state: %w", err)
	}
	return nil
}

func (s *Store) UpdateFeedIcon(id, iconData string) error {
	_, err := s.db.Exec(`UPDATE feeds SET icon_data = ? WHERE id = ?`, iconData, id)
	if err != nil {
		return fmt.Errorf("update feed icon: %w", err)
	}
	return nil
}

func (s *Store) DeleteFeed(id string) error {
	if _, err := s.db.Exec(`DELETE FROM feeds WHERE id = ?`, id); err != nil {
		return fmt.Errorf("delete feed: %w", err)
	}
	return nil
}

type rowScanner interface {
	Scan(dest ...any) error
}

func scanFeed(r rowScanner) (Feed, error) {
	var f Feed
	var catID sql.NullString
	err := r.Scan(
		&f.ID, &catID, &f.Title, &f.FeedURL, &f.SiteURL,
		&f.IconData, &f.ETag, &f.LastModified, &f.LastFetchedAt, &f.LastError,
	)
	if err != nil {
		return Feed{}, err
	}
	f.CategoryID = catID.String
	return f, nil
}
