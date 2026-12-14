// Package db provides pure-Go SQLite persistence for Feeder's categories,
// feeds, and articles.
package db

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

type Category struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	CreatedAt string `json:"createdAt"`
}

type Feed struct {
	ID            string `json:"id"`
	CategoryID    string `json:"categoryId"`
	Title         string `json:"title"`
	FeedURL       string `json:"feedUrl"`
	SiteURL       string `json:"siteUrl"`
	IconData      string `json:"iconData"`
	ETag          string `json:"etag"`
	LastModified  string `json:"lastModified"`
	LastFetchedAt string `json:"lastFetchedAt"`
	LastError     string `json:"lastError"`
}

type Article struct {
	ID          string `json:"id"`
	FeedID      string `json:"feedId"`
	GUID        string `json:"guid"`
	Title       string `json:"title"`
	URL         string `json:"url"`
	Author      string `json:"author"`
	Summary     string `json:"summary"`
	Content     string `json:"content"`
	FullContent string `json:"fullContent"`
	Image       string `json:"image"`
	PublishedAt string `json:"publishedAt"`
	Read        bool   `json:"read"`
	Starred     bool   `json:"starred"`
}

// DataDir returns the directory for Feeder's persistent data.
// FEEDER_DATA_DIR overrides the default $XDG_DATA_HOME/feeder
// (falling back to ~/.local/share/feeder).
func DataDir() (string, error) {
	if d := os.Getenv("FEEDER_DATA_DIR"); d != "" {
		return d, nil
	}
	if xdg := os.Getenv("XDG_DATA_HOME"); xdg != "" {
		return filepath.Join(xdg, "feeder"), nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("resolve home directory: %w", err)
	}
	return filepath.Join(home, ".local", "share", "feeder"), nil
}

// DefaultPath returns the default SQLite database file path.
func DefaultPath() (string, error) {
	dir, err := DataDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "feeder.db"), nil
}

// Store wraps a SQLite database connection.
type Store struct {
	db *sql.DB
}

// Open opens (or creates) the SQLite database at path, configures WAL mode and
// foreign keys, and runs schema migrations.
func Open(path string) (*Store, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("create db directory: %w", err)
	}

	conn, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	conn.SetMaxOpenConns(1)

	for _, pragma := range []string{
		"PRAGMA journal_mode = WAL;",
		"PRAGMA foreign_keys = ON;",
		"PRAGMA busy_timeout = 5000;",
	} {
		if _, err := conn.Exec(pragma); err != nil {
			conn.Close()
			return nil, fmt.Errorf("exec %s: %w", pragma, err)
		}
	}

	if err := migrate(conn); err != nil {
		conn.Close()
		return nil, err
	}

	return &Store{db: conn}, nil
}

// Close closes the underlying database connection.
func (s *Store) Close() error {
	return s.db.Close()
}

func migrate(conn *sql.DB) error {
	const schema = `
CREATE TABLE IF NOT EXISTS categories (
	id TEXT PRIMARY KEY,
	title TEXT NOT NULL,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feeds (
	id TEXT PRIMARY KEY,
	category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
	title TEXT NOT NULL,
	feed_url TEXT NOT NULL UNIQUE,
	site_url TEXT NOT NULL DEFAULT '',
	icon_data TEXT NOT NULL DEFAULT '',
	etag TEXT NOT NULL DEFAULT '',
	last_modified TEXT NOT NULL DEFAULT '',
	last_fetched_at TEXT NOT NULL DEFAULT '',
	last_error TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS articles (
	id TEXT PRIMARY KEY,
	feed_id TEXT NOT NULL REFERENCES feeds(id) ON DELETE CASCADE,
	guid TEXT NOT NULL,
	title TEXT NOT NULL,
	url TEXT NOT NULL,
	author TEXT NOT NULL DEFAULT '',
	summary TEXT NOT NULL DEFAULT '',
	content TEXT NOT NULL DEFAULT '',
	full_content TEXT NOT NULL DEFAULT '',
	image TEXT NOT NULL DEFAULT '',
	published_at TEXT NOT NULL,
	read INTEGER NOT NULL DEFAULT 0,
	starred INTEGER NOT NULL DEFAULT 0,
	UNIQUE(feed_id, guid)
);

CREATE INDEX IF NOT EXISTS idx_articles_feed_published ON articles(feed_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);
`
	if _, err := conn.Exec(schema); err != nil {
		return fmt.Errorf("migrate schema: %w", err)
	}
	return nil
}

func newID() string {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b[:])
}

func nullStr(s string) sql.NullString {
	return sql.NullString{String: s, Valid: s != ""}
}
