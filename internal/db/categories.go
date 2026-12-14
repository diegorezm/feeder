package db

import (
	"database/sql"
	"errors"
	"fmt"
	"time"
)

func (s *Store) ListCategories() ([]Category, error) {
	rows, err := s.db.Query(`SELECT id, title, created_at FROM categories ORDER BY title COLLATE NOCASE ASC, created_at ASC`)
	if err != nil {
		return nil, fmt.Errorf("list categories: %w", err)
	}
	defer rows.Close()

	cats := []Category{}
	for rows.Next() {
		var c Category
		if err := rows.Scan(&c.ID, &c.Title, &c.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan category: %w", err)
		}
		cats = append(cats, c)
	}
	return cats, rows.Err()
}

func (s *Store) CreateCategory(title string) (Category, error) {
	c := Category{
		ID:        newID(),
		Title:     title,
		CreatedAt: time.Now().UTC().Format(time.RFC3339),
	}
	if _, err := s.db.Exec(
		`INSERT INTO categories (id, title, created_at) VALUES (?, ?, ?)`,
		c.ID, c.Title, c.CreatedAt,
	); err != nil {
		return Category{}, fmt.Errorf("create category: %w", err)
	}
	return c, nil
}

func (s *Store) RenameCategory(id, title string) error {
	res, err := s.db.Exec(`UPDATE categories SET title = ? WHERE id = ?`, title, id)
	if err != nil {
		return fmt.Errorf("rename category: %w", err)
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return sql.ErrNoRows
	}
	return nil
}

func (s *Store) DeleteCategory(id string) error {
	if _, err := s.db.Exec(`DELETE FROM categories WHERE id = ?`, id); err != nil {
		return fmt.Errorf("delete category: %w", err)
	}
	return nil
}

func (s *Store) FindCategoryByTitle(title string) (Category, bool, error) {
	var c Category
	err := s.db.QueryRow(
		`SELECT id, title, created_at FROM categories WHERE title = ? COLLATE NOCASE LIMIT 1`,
		title,
	).Scan(&c.ID, &c.Title, &c.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return Category{}, false, nil
	}
	if err != nil {
		return Category{}, false, fmt.Errorf("find category: %w", err)
	}
	return c, true, nil
}
