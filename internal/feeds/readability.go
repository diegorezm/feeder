package feeds

import (
	"bytes"
	"context"
	"fmt"
	"net/http"
	"strings"

	readability "codeberg.org/readeck/go-readability/v2"
)

// Standard browser User-Agent for full-article fetches; many news sites reject
// custom bot/reader agents with 403.
const browserUserAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

// FetchFullContent downloads articleURL, extracts the readable article body
// using go-readability, and sanitizes the HTML with bluemonday.
func (f *Fetcher) FetchFullContent(ctx context.Context, articleURL string) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, articleURL, nil)
	if err != nil {
		return "", fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("User-Agent", browserUserAgent)
	req.Header.Set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
	req.Header.Set("Accept-Language", "pt-BR,pt;q=0.9,en;q=0.8")

	resp, err := f.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("fetch article: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("http %d", resp.StatusCode)
	}

	art, err := readability.FromReader(resp.Body, resp.Request.URL)
	if err != nil {
		return "", fmt.Errorf("extract readability: %w", err)
	}

	var buf bytes.Buffer
	if err := art.RenderHTML(&buf); err != nil {
		return "", fmt.Errorf("render html: %w", err)
	}

	clean := strings.TrimSpace(f.ugc.Sanitize(buf.String()))
	if clean == "" {
		return "", fmt.Errorf("empty extracted article content")
	}
	return clean, nil
}
