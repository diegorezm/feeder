// Package config loads Feeder's YAML configuration.
//
// Layout (all files optional; missing files fall back to defaults):
//
//	~/.config/feeder/
//	  config.yaml      app settings (theme name, ...)
//	  keybinds.yaml    action -> list of keys
//	  reader.yaml      reader typography, independent from the app theme
//	  themes/<name>.yaml  user themes (colors merged over the built-in base)
//
// FEEDER_CONFIG_DIR overrides the directory.
package config

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"

	"go.yaml.in/yaml/v3"
)

type App struct {
	Theme string `yaml:"theme" json:"theme"`
}

type Theme struct {
	Name string `yaml:"name" json:"name"`
	// Base is the built-in theme the colors are merged over ("dark" or "light").
	Base   string            `yaml:"base" json:"base"`
	Colors map[string]string `yaml:"colors" json:"colors"`
}

type Reader struct {
	FontFamily string  `yaml:"font_family" json:"fontFamily"`
	FontSize   int     `yaml:"font_size" json:"fontSize"`     // px
	LineHeight float64 `yaml:"line_height" json:"lineHeight"` // unitless
	MaxWidth   int     `yaml:"max_width" json:"maxWidth"`     // ch
	// Theme is "app" (follow the app theme) or the name of a reader palette.
	Theme  string            `yaml:"theme" json:"theme"`
	Colors map[string]string `yaml:"colors" json:"colors"`
}

// Keybinds maps an action name to one or more key sequences (e.g. "j", "g g", "ctrl+r").
type Keybinds map[string][]string

type Settings struct {
	Dir      string   `json:"dir"`
	App      App      `json:"app"`
	Theme    Theme    `json:"theme"`
	Reader   Reader   `json:"reader"`
	Keybinds Keybinds `json:"keybinds"`
}

func Dir() (string, error) {
	if d := os.Getenv("FEEDER_CONFIG_DIR"); d != "" {
		return d, nil
	}
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "feeder"), nil
}

var themeName = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

// Load reads every config file from dir, applying defaults for anything missing.
func Load(dir string) (Settings, error) {
	s := Settings{
		Dir:      dir,
		App:      App{Theme: "dark"},
		Reader:   defaultReader(),
		Keybinds: defaultKeybinds(),
	}

	if err := readYAML(filepath.Join(dir, "config.yaml"), &s.App); err != nil {
		return s, err
	}
	if err := readYAML(filepath.Join(dir, "reader.yaml"), &s.Reader); err != nil {
		return s, err
	}

	var userKeys Keybinds
	if err := readYAML(filepath.Join(dir, "keybinds.yaml"), &userKeys); err != nil {
		return s, err
	}
	for action, keys := range userKeys {
		s.Keybinds[action] = keys // per-action override; empty list disables
	}

	theme, err := loadTheme(dir, s.App.Theme)
	if err != nil {
		return s, err
	}
	s.Theme = theme
	return s, nil
}

func loadTheme(dir, name string) (Theme, error) {
	if t, ok := builtinThemes[name]; ok {
		return t.clone(), nil
	}
	if !themeName.MatchString(name) {
		return Theme{}, fmt.Errorf("invalid theme name %q", name)
	}

	var user Theme
	path := filepath.Join(dir, "themes", name+".yaml")
	if _, err := os.Stat(path); err != nil {
		return Theme{}, fmt.Errorf("theme %q not found (%s)", name, path)
	}
	if err := readYAML(path, &user); err != nil {
		return Theme{}, err
	}

	base, ok := builtinThemes[user.Base]
	if !ok {
		base = builtinThemes["dark"]
	}
	t := base.clone()
	t.Name = name
	t.Base = base.Name
	for k, v := range user.Colors {
		t.Colors[k] = v
	}
	return t, nil
}

func readYAML(path string, out any) error {
	data, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if err := yaml.Unmarshal(data, out); err != nil {
		return fmt.Errorf("%s: %w", path, err)
	}
	return nil
}

func (t Theme) clone() Theme {
	c := t
	c.Colors = make(map[string]string, len(t.Colors))
	for k, v := range t.Colors {
		c.Colors[k] = v
	}
	return c
}
