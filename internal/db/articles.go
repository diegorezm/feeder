package db

import (
	"fmt"
	"strings"
	"time"
)

func (s *Store) UpsertArticles(feedID string, articles []Article) (int, error) {
	if len(articles) == 0 {
		return 0, nil
	}

	tx, err := s.db.Begin()
	if err != nil {
		return 0, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback()

	stmt, err := tx.Prepare(`
		INSERT OR IGNORE INTO articles (
			id, feed_id, guid, title, url, author, summary, content, full_content, image, published_at, read, starred
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`)
	if err != nil {
		return 0, fmt.Errorf("prepare upsert: %w", err)
	}
	defer stmt.Close()

	inserted := 0
	for _, a := range articles {
		id := a.ID
		if id == "" {
			id = newID()
		}
		res, err := stmt.Exec(
			id, feedID, a.GUID, a.Title, a.URL, a.Author, a.Summary,
			a.Content, a.FullContent, a.Image, a.PublishedAt, boolToInt(a.Read), boolToInt(a.Starred),
		)
		if err != nil {
			return 0, fmt.Errorf("insert article: %w", err)
		}
		n, _ := res.RowsAffected()
		inserted += int(n)
	}

	if err := tx.Commit(); err != nil {
		return 0, fmt.Errorf("commit upsert: %w", err)
	}
	return inserted, nil
}

func (s *Store) ListArticles(source, filter, query string, limit, offset int) ([]Article, error) {
	if limit <= 0 {
		limit = 100
	}
	if offset < 0 {
		offset = 0
	}

	where, args := buildArticleWhere(source, filter, query)
	q := `SELECT id, feed_id, guid, title, url, author, summary, content, full_content, image, published_at, read, starred FROM articles`
	if len(where) > 0 {
		q += " WHERE " + strings.Join(where, " AND ")
	}
	q += " ORDER BY published_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	rows, err := s.db.Query(q, args...)
	if err != nil {
		return nil, fmt.Errorf("list articles: %w", err)
	}
	defer rows.Close()

	articles := []Article{}
	for rows.Next() {
		a, err := scanArticle(rows)
		if err != nil {
			return nil, fmt.Errorf("scan article: %w", err)
		}
		articles = append(articles, a)
	}
	return articles, rows.Err()
}

func (s *Store) GetArticle(id string) (Article, error) {
	row := s.db.QueryRow(`
		SELECT id, feed_id, guid, title, url, author, summary, content, full_content, image, published_at, read, starred
		FROM articles
		WHERE id = ?
	`, id)
	a, err := scanArticle(row)
	if err != nil {
		return Article{}, fmt.Errorf("get article: %w", err)
	}
	return a, nil
}

func (s *Store) UnreadCounts() (map[string]int, error) {
	counts := map[string]int{
		"all":   0,
		"today": 0,
	}

	rows, err := s.db.Query(`
		SELECT f.id, COALESCE(f.category_id, ''), COUNT(a.id)
		FROM feeds f
		LEFT JOIN articles a ON a.feed_id = f.id AND a.read = 0
		GROUP BY f.id
	`)
	if err != nil {
		return nil, fmt.Errorf("unread counts: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var feedID, catID string
		var n int
		if err := rows.Scan(&feedID, &catID, &n); err != nil {
			return nil, fmt.Errorf("scan unread count: %w", err)
		}
		counts["feed:"+feedID] = n
		counts["all"] += n
		if catID != "" {
			counts["cat:"+catID] += n
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	var todayCount int
	if err := s.db.QueryRow(
		`SELECT COUNT(*) FROM articles WHERE read = 0 AND published_at >= ?`,
		todayStartUTC(),
	).Scan(&todayCount); err != nil {
		return nil, fmt.Errorf("today unread count: %w", err)
	}
	counts["today"] = todayCount

	return counts, nil
}

func (s *Store) SetRead(id string, read bool) error {
	_, err := s.db.Exec(`UPDATE articles SET read = ? WHERE id = ?`, boolToInt(read), id)
	if err != nil {
		return fmt.Errorf("set read: %w", err)
	}
	return nil
}

func (s *Store) SetStarred(id string, starred bool) error {
	_, err := s.db.Exec(`UPDATE articles SET starred = ? WHERE id = ?`, boolToInt(starred), id)
	if err != nil {
		return fmt.Errorf("set starred: %w", err)
	}
	return nil
}

func (s *Store) MarkAllRead(source string) error {
	where, args := buildSourceWhere(source)
	q := `UPDATE articles SET read = 1 WHERE read = 0`
	if len(where) > 0 {
		q += " AND " + strings.Join(where, " AND ")
	}
	if _, err := s.db.Exec(q, args...); err != nil {
		return fmt.Errorf("mark all read: %w", err)
	}
	return nil
}

func (s *Store) SaveFullContent(id, fullContent string) error {
	_, err := s.db.Exec(`UPDATE articles SET full_content = ? WHERE id = ?`, fullContent, id)
	if err != nil {
		return fmt.Errorf("save full content: %w", err)
	}
	return nil
}

func buildArticleWhere(source, filter, query string) ([]string, []any) {
	where, args := buildSourceWhere(source)

	switch filter {
	case "unread":
		where = append(where, "read = 0")
	case "starred":
		where = append(where, "starred = 1")
	}

	if q := strings.TrimSpace(query); q != "" {
		like := "%" + q + "%"
		where = append(where, "(title LIKE ? OR summary LIKE ?)")
		args = append(args, like, like)
	}
	return where, args
}

func buildSourceWhere(source string) ([]string, []any) {
	switch {
	case source == "today":
		return []string{"published_at >= ?"}, []any{todayStartUTC()}
	case strings.HasPrefix(source, "cat:"):
		catID := strings.TrimPrefix(source, "cat:")
		return []string{"feed_id IN (SELECT id FROM feeds WHERE category_id = ?)"}, []any{catID}
	case strings.HasPrefix(source, "feed:"):
		feedID := strings.TrimPrefix(source, "feed:")
		return []string{"feed_id = ?"}, []any{feedID}
	default:
		return nil, nil
	}
}

func todayStartUTC() string {
	now := time.Now()
	start := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	return start.UTC().Format(time.RFC3339)
}

func scanArticle(r rowScanner) (Article, error) {
	var a Article
	var readInt, starredInt int
	err := r.Scan(
		&a.ID, &a.FeedID, &a.GUID, &a.Title, &a.URL, &a.Author,
		&a.Summary, &a.Content, &a.FullContent, &a.Image, &a.PublishedAt,
		&readInt, &starredInt,
	)
	if err != nil {
		return Article{}, err
	}
	a.Read = readInt != 0
	a.Starred = starredInt != 0
	return a, nil
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
