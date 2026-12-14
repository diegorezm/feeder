package feeds

import (
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"

	xhtml "golang.org/x/net/html"
)

const maxFaviconBytes = 32 * 1024

// FetchFavicon best-effort fetches a site's icon (<link rel="icon"> or
// /favicon.ico) and returns it as a base64 data URI if it is an image <= 32KB.
// Returns "" on any failure.
func (f *Fetcher) FetchFavicon(ctx context.Context, siteURL string) string {
	if strings.TrimSpace(siteURL) == "" {
		return ""
	}

	var candidates []string
	if body, finalURL, _, _, status, err := f.doGet(ctx, siteURL, "", ""); err == nil && status >= 200 && status < 300 {
		if iconURL, ok := discoverIconURL(strings.NewReader(string(body)), finalURL); ok {
			candidates = append(candidates, iconURL)
		}
		if u, err := url.Parse(finalURL); err == nil {
			candidates = append(candidates, fmt.Sprintf("%s://%s/favicon.ico", u.Scheme, u.Host))
		}
	} else if u, err := url.Parse(siteURL); err == nil && u.Scheme != "" && u.Host != "" {
		candidates = append(candidates, fmt.Sprintf("%s://%s/favicon.ico", u.Scheme, u.Host))
	}

	for _, c := range candidates {
		if dataURI := f.downloadFavicon(ctx, c); dataURI != "" {
			return dataURI
		}
	}
	return ""
}

func (f *Fetcher) downloadFavicon(ctx context.Context, iconURL string) string {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, iconURL, nil)
	if err != nil {
		return ""
	}
	req.Header.Set("User-Agent", userAgent)

	resp, err := f.client.Do(req)
	if err != nil {
		return ""
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return ""
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxFaviconBytes+1))
	if err != nil || len(data) == 0 || len(data) > maxFaviconBytes {
		return ""
	}

	mimeType := strings.TrimSpace(strings.Split(resp.Header.Get("Content-Type"), ";")[0])
	if !strings.HasPrefix(mimeType, "image/") {
		detected := http.DetectContentType(data)
		if !strings.HasPrefix(detected, "image/") {
			return ""
		}
		mimeType = detected
	}

	return fmt.Sprintf("data:%s;base64,%s", mimeType, base64.StdEncoding.EncodeToString(data))
}

func discoverIconURL(r io.Reader, baseURL string) (string, bool) {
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
			var rel, href string
			for _, a := range n.Attr {
				switch strings.ToLower(a.Key) {
				case "rel":
					rel = strings.ToLower(a.Val)
				case "href":
					href = strings.TrimSpace(a.Val)
				}
			}
			if hasToken(rel, "icon") && href != "" {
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
