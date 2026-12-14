package feeds

import (
	"encoding/xml"
	"fmt"
	"strings"

	"github.com/diegorezm/feeder/internal/db"
)

type OPMLFeed struct {
	Title    string
	FeedURL  string
	SiteURL  string
	Category string
}

type opmlDoc struct {
	XMLName xml.Name `xml:"opml"`
	Version string   `xml:"version,attr"`
	Head    opmlHead `xml:"head"`
	Body    opmlBody `xml:"body"`
}

type opmlHead struct {
	Title string `xml:"title"`
}

type opmlBody struct {
	Outlines []opmlOutline `xml:"outline"`
}

type opmlOutline struct {
	Text     string        `xml:"text,attr"`
	Title    string        `xml:"title,attr,omitempty"`
	Type     string        `xml:"type,attr,omitempty"`
	XMLURL   string        `xml:"xmlUrl,attr,omitempty"`
	HTMLURL  string        `xml:"htmlUrl,attr,omitempty"`
	Category string        `xml:"category,attr,omitempty"`
	Outlines []opmlOutline `xml:"outline,omitempty"`
}

// ParseOPML parses an OPML 2.0 XML document into a flat list of feeds with
// their enclosing folder name as Category.
func ParseOPML(xmlContent string) ([]OPMLFeed, error) {
	var doc opmlDoc
	if err := xml.Unmarshal([]byte(xmlContent), &doc); err != nil {
		return nil, fmt.Errorf("parse opml: %w", err)
	}

	var out []OPMLFeed
	var walk func(outlines []opmlOutline, category string)
	walk = func(outlines []opmlOutline, category string) {
		for _, o := range outlines {
			label := strings.TrimSpace(o.Title)
			if label == "" {
				label = strings.TrimSpace(o.Text)
			}
			if strings.TrimSpace(o.XMLURL) != "" {
				cat := category
				if cat == "" && o.Category != "" {
					// OPML 2.0 category attribute (used by `newsboat --export-to-opml2`),
					// e.g. category="brasil,dados" -> use the first tag as category.
					first := strings.Split(o.Category, ",")[0]
					cat = strings.TrimSpace(strings.TrimLeft(first, "/"))
				}
				out = append(out, OPMLFeed{
					Title:    label,
					FeedURL:  strings.TrimSpace(o.XMLURL),
					SiteURL:  strings.TrimSpace(o.HTMLURL),
					Category: cat,
				})
				continue
			}
			if len(o.Outlines) > 0 {
				nextCat := label
				if nextCat == "" {
					nextCat = category
				}
				walk(o.Outlines, nextCat)
			}
		}
	}
	walk(doc.Body.Outlines, "")
	return out, nil
}

// ExportOPML serializes categories and feeds into an OPML 2.0 XML document.
func ExportOPML(categories []db.Category, feeds []db.Feed) (string, error) {
	byCat := make(map[string][]opmlOutline)
	var uncategorized []opmlOutline

	for _, f := range feeds {
		o := opmlOutline{
			Text:    f.Title,
			Title:   f.Title,
			Type:    "rss",
			XMLURL:  f.FeedURL,
			HTMLURL: f.SiteURL,
		}
		if f.CategoryID == "" {
			uncategorized = append(uncategorized, o)
		} else {
			byCat[f.CategoryID] = append(byCat[f.CategoryID], o)
		}
	}

	var bodyOutlines []opmlOutline
	for _, c := range categories {
		children := byCat[c.ID]
		if len(children) == 0 {
			continue
		}
		bodyOutlines = append(bodyOutlines, opmlOutline{
			Text:     c.Title,
			Title:    c.Title,
			Outlines: children,
		})
	}
	bodyOutlines = append(bodyOutlines, uncategorized...)

	doc := opmlDoc{
		Version: "2.0",
		Head:    opmlHead{Title: "Feeder Subscriptions"},
		Body:    opmlBody{Outlines: bodyOutlines},
	}
	raw, err := xml.MarshalIndent(doc, "", "  ")
	if err != nil {
		return "", fmt.Errorf("marshal opml: %w", err)
	}
	return xml.Header + string(raw) + "\n", nil
}
