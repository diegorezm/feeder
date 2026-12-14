package config

// Color keys map 1:1 to CSS variables (--<key>) consumed by the frontend.
var builtinThemes = map[string]Theme{
	"dark": {
		Name: "dark",
		Base: "dark",
		Colors: map[string]string{
			"background":         "#1d1b1a",
			"foreground":         "#ece7e3",
			"sidebar":            "#252220",
			"sidebar-foreground": "#ece7e3",
			"card":               "#282523",
			"card-foreground":    "#ece7e3",
			"popover":            "#2c2927",
			"popover-foreground": "#ece7e3",
			"muted":              "#2c2927",
			"muted-foreground":   "#a39b94",
			"accent":             "#35312e",
			"accent-foreground":  "#ece7e3",
			"primary":            "#f0a37a",
			"primary-foreground": "#1d1b1a",
			"border":             "#3a3532",
			"ring":               "#f0a37a",
			"unread":             "#f0a37a",
		},
	},
	"light": {
		Name: "light",
		Base: "light",
		Colors: map[string]string{
			"background":         "#fbfaf9",
			"foreground":         "#1f1c1a",
			"sidebar":            "#f2efec",
			"sidebar-foreground": "#1f1c1a",
			"card":               "#ffffff",
			"card-foreground":    "#1f1c1a",
			"popover":            "#ffffff",
			"popover-foreground": "#1f1c1a",
			"muted":              "#f0ece9",
			"muted-foreground":   "#6b635d",
			"accent":             "#e9e4e0",
			"accent-foreground":  "#1f1c1a",
			"primary":            "#c4602f",
			"primary-foreground": "#ffffff",
			"border":             "#e2ddd8",
			"ring":               "#c4602f",
			"unread":             "#c4602f",
		},
	},
}

func defaultReader() Reader {
	return Reader{
		FontFamily:      "Georgia, 'Noto Serif', serif",
		FontSize:        18,
		LineHeight:      1.7,
		MaxWidth:        70,
		AutoFullContent: true,
		Theme:           "app",
		Colors:          map[string]string{},
	}
}

// DefaultKeybinds returns a fresh copy of the default keybind map.
func DefaultKeybinds() Keybinds {
	return Keybinds{
		"next-article":     {"j"},
		"prev-article":     {"k"},
		"next-feed":        {"shift+j"},
		"prev-feed":        {"shift+k"},
		"open-article":     {"enter", "o"},
		"open-in-browser":  {"v"},
		"toggle-read":      {"m"},
		"toggle-star":      {"s"},
		"mark-all-read":    {"shift+a"},
		"refresh":          {"r"},
		"search":           {"/"},
		"focus-sidebar":    {"h"},
		"focus-list":       {"l"},
		"scroll-down":        {"space"},
		"scroll-up":          {"shift+space"},
		"scroll-half-down":   {"ctrl+d"},
		"scroll-half-up":     {"ctrl+u"},
		"reader-font-up":   {"ctrl+="},
		"reader-font-down": {"ctrl+-"},
		"settings":           {"ctrl+,"},
		"command-palette":    {"ctrl+k"},
		"toggle-sidebar":     {"ctrl+b"},
		"toggle-list":        {"ctrl+l"},
		"maximize-reader":    {"f"},
		"fetch-full-content": {"c"},
		"add-feed":           {"a"},
		"help":               {"?"},
		"go-top":             {"g g"},
		"go-bottom":          {"shift+g"},
		"go-all":             {"g a"},
		"go-unread":          {"g u"},
		"go-starred":         {"g s"},
	}
}
