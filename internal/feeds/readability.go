package feeds

import (
	"bytes"
	"context"
	"fmt"
	"net/http"

	readability "codeberg.org/readeck/go-readability/v2"
)

// FetchFullContent downloads articleURL, extracts the readable article body
// using go-readability, and sanitizes the HTML with bluemonday.
func (f *Fetcher) FetchFullContent(ctx context.Context, articleURL string) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, articleURL, nil)
	if err != nil {
		return "", fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("User-Agent", userAgent)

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

	return f.ugc.Sanitize(buf.String()), nil
}
