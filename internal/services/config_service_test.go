package services

import (
	"os"
	"path/filepath"
	"reflect"
	"sync/atomic"
	"testing"
	"time"

	"github.com/diegorezm/feeder/internal/config"
)

func TestConfigServiceSaveAndList(t *testing.T) {
	dir := t.TempDir()
	svc := NewConfigService(dir)

	s, err := svc.SaveApp(config.App{Theme: "light", RefreshMinutes: 10})
	if err != nil {
		t.Fatalf("SaveApp() error = %v", err)
	}
	if s.App.Theme != "light" || s.App.RefreshMinutes != 10 {
		t.Errorf("unexpected App: %+v", s.App)
	}

	s, err = svc.SaveReader(config.Reader{
		FontFamily: "Georgia, serif",
		FontSize:   20,
		LineHeight: 1.6,
		MaxWidth:   68,
		Theme:      "sepia",
	})
	if err != nil {
		t.Fatalf("SaveReader() error = %v", err)
	}
	if s.Reader.Theme != "sepia" || s.Reader.FontSize != 20 {
		t.Errorf("unexpected Reader: %+v", s.Reader)
	}

	kb := svc.DefaultKeybinds()
	kb["refresh"] = []string{"f5"}
	s, err = svc.SaveKeybinds(kb)
	if err != nil {
		t.Fatalf("SaveKeybinds() error = %v", err)
	}
	if !reflect.DeepEqual(s.Keybinds["refresh"], []string{"f5"}) {
		t.Errorf("unexpected refresh keybind: %v", s.Keybinds["refresh"])
	}

	themes, err := svc.ListThemes()
	if err != nil {
		t.Fatalf("ListThemes() error = %v", err)
	}
	if !reflect.DeepEqual(themes, []string{"dark", "light"}) {
		t.Errorf("ListThemes() = %v, want [dark light]", themes)
	}
}

func TestConfigServiceWatchMissingDir(t *testing.T) {
	svc := NewConfigService(filepath.Join(t.TempDir(), "does-not-exist"))
	stop := svc.Watch(func() {})
	stop()
	stop() // idempotent
}

func TestConfigServiceWatchDebouncesYAML(t *testing.T) {
	dir := t.TempDir()
	svc := NewConfigService(dir)

	var calls atomic.Int32
	ch := make(chan struct{}, 4)
	stop := svc.Watch(func() {
		calls.Add(1)
		select {
		case ch <- struct{}{}:
		default:
		}
	})
	defer stop()

	// Non-YAML file should not trigger.
	if err := os.WriteFile(filepath.Join(dir, "ignore.txt"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	// Rapid YAML writes should debounce into one call.
	for i := 0; i < 3; i++ {
		if err := os.WriteFile(filepath.Join(dir, "config.yaml"), []byte("theme: light\n"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	select {
	case <-ch:
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for Watch onChange")
	}

	// Give a little time to ensure no extra debounced calls arrive.
	time.Sleep(100 * time.Millisecond)
	if got := calls.Load(); got != 1 {
		t.Errorf("onChange called %d times, want 1", got)
	}
}
