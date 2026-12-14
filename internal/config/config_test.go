package config

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestLoadDefaults(t *testing.T) {
	dir := t.TempDir()
	s, err := Load(dir)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if s.App.Theme != "dark" {
		t.Errorf("App.Theme = %q, want %q", s.App.Theme, "dark")
	}
	if s.App.RefreshMinutes != 15 {
		t.Errorf("App.RefreshMinutes = %d, want 15", s.App.RefreshMinutes)
	}
	if s.Reader.Theme != "app" || s.Reader.FontSize != 18 {
		t.Errorf("unexpected Reader defaults: %+v", s.Reader)
	}
	if !reflect.DeepEqual(s.Keybinds, DefaultKeybinds()) {
		t.Errorf("Keybinds mismatch")
	}
}

func TestLoadRefreshMinutesBackwardCompatAndClamp(t *testing.T) {
	dir := t.TempDir()

	// Missing refresh_minutes keeps default 15.
	if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte("theme: light\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	s, err := Load(dir)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if s.App.Theme != "light" || s.App.RefreshMinutes != 15 {
		t.Errorf("got %+v, want theme=light refresh_minutes=15", s.App)
	}

	// 0 disables auto-refresh.
	if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte("theme: dark\nrefresh_minutes: 0\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	s, err = Load(dir)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if s.App.RefreshMinutes != 0 {
		t.Errorf("RefreshMinutes = %d, want 0", s.App.RefreshMinutes)
	}

	// Negative values clamp to 0.
	if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte("theme: dark\nrefresh_minutes: -10\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	s, err = Load(dir)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if s.App.RefreshMinutes != 0 {
		t.Errorf("RefreshMinutes = %d, want 0", s.App.RefreshMinutes)
	}
}

func TestSaveAndLoadRoundTrip(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "nested", "feeder")

	wantApp := App{Theme: "light", RefreshMinutes: 30}
	if err := SaveApp(dir, wantApp); err != nil {
		t.Fatalf("SaveApp() error = %v", err)
	}

	wantReader := Reader{
		FontFamily: "Inter, sans-serif",
		FontSize:   20,
		LineHeight: 1.8,
		MaxWidth:   80,
		Theme:      "sepia",
		Colors:     map[string]string{"accent": "#ff0000"},
	}
	if err := SaveReader(dir, wantReader); err != nil {
		t.Fatalf("SaveReader() error = %v", err)
	}

	wantKeys := DefaultKeybinds()
	wantKeys["refresh"] = []string{"R", "f5"}
	wantKeys["search"] = []string{} // disabled
	if err := SaveKeybinds(dir, wantKeys); err != nil {
		t.Fatalf("SaveKeybinds() error = %v", err)
	}

	got, err := Load(dir)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if got.App != wantApp {
		t.Errorf("App = %+v, want %+v", got.App, wantApp)
	}
	if !reflect.DeepEqual(got.Reader, wantReader) {
		t.Errorf("Reader = %+v, want %+v", got.Reader, wantReader)
	}
	if !reflect.DeepEqual(got.Keybinds, wantKeys) {
		t.Errorf("Keybinds = %+v, want %+v", got.Keybinds, wantKeys)
	}
}

func TestDefaultKeybindsReturnsFreshCopy(t *testing.T) {
	a := DefaultKeybinds()
	a["refresh"] = []string{"x"}
	b := DefaultKeybinds()
	if reflect.DeepEqual(a["refresh"], b["refresh"]) {
		t.Errorf("mutating DefaultKeybinds() affected subsequent call")
	}
}

func TestListThemes(t *testing.T) {
	dir := t.TempDir()

	// No themes/ directory yet -> built-ins only.
	got, err := ListThemes(dir)
	if err != nil {
		t.Fatalf("ListThemes() error = %v", err)
	}
	want := []string{"dark", "light"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("ListThemes() = %v, want %v", got, want)
	}

	themesDir := filepath.Join(dir, "themes")
	if err := os.MkdirAll(themesDir, 0o755); err != nil {
		t.Fatal(err)
	}
	// Valid custom theme.
	if err := os.WriteFile(filepath.Join(themesDir, "nord.yaml"), []byte("base: dark\ncolors:\n  background: '#2e3440'\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	// Invalid name (spaces), non-yaml, and broken yaml should all be skipped.
	if err := os.WriteFile(filepath.Join(themesDir, "bad name.yaml"), []byte("base: dark\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(themesDir, "notes.txt"), []byte("hi"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(themesDir, "broken.yaml"), []byte(":::not yaml"), 0o644); err != nil {
		t.Fatal(err)
	}

	got, err = ListThemes(dir)
	if err != nil {
		t.Fatalf("ListThemes() error = %v", err)
	}
	want = []string{"dark", "light", "nord"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("ListThemes() = %v, want %v", got, want)
	}
}
