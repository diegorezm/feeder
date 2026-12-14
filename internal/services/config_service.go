package services

import (
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/diegorezm/feeder/internal/config"
	"github.com/fsnotify/fsnotify"
)

// ConfigService exposes the YAML configuration to the frontend.
type ConfigService struct {
	dir string
}

func NewConfigService(dir string) *ConfigService {
	return &ConfigService{dir: dir}
}

// Get reloads and returns the current settings from disk.
func (s *ConfigService) Get() (config.Settings, error) {
	return config.Load(s.dir)
}

// ListThemes returns all available theme names (built-ins and user themes).
func (s *ConfigService) ListThemes() ([]string, error) {
	return config.ListThemes(s.dir)
}

// DefaultKeybinds returns a fresh copy of the default keybinds.
func (s *ConfigService) DefaultKeybinds() config.Keybinds {
	return config.DefaultKeybinds()
}

// SaveApp persists app settings and returns the reloaded settings.
func (s *ConfigService) SaveApp(app config.App) (config.Settings, error) {
	if err := config.SaveApp(s.dir, app); err != nil {
		return config.Settings{}, err
	}
	return config.Load(s.dir)
}

// SaveReader persists reader settings and returns the reloaded settings.
func (s *ConfigService) SaveReader(reader config.Reader) (config.Settings, error) {
	if err := config.SaveReader(s.dir, reader); err != nil {
		return config.Settings{}, err
	}
	return config.Load(s.dir)
}

// SaveKeybinds persists keybinds and returns the reloaded settings.
func (s *ConfigService) SaveKeybinds(keybinds config.Keybinds) (config.Settings, error) {
	if err := config.SaveKeybinds(s.dir, keybinds); err != nil {
		return config.Settings{}, err
	}
	return config.Load(s.dir)
}

// WatchConfig watches dir (and dir/themes if present) for YAML changes,
// debouncing rapid edits by ~200ms before calling onChange.
// Kept as a package function so Wails does not bind it as an RPC method.
func WatchConfig(dir string, onChange func()) (stop func()) {
	if onChange == nil {
		return func() {}
	}
	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		return func() {}
	}
	if err := watcher.Add(dir); err != nil {
		_ = watcher.Close()
		return func() {}
	}
	themesDir := filepath.Join(dir, "themes")
	_ = watcher.Add(themesDir)

	done := make(chan struct{})
	var once sync.Once
	stop = func() {
		once.Do(func() {
			close(done)
			_ = watcher.Close()
		})
	}

	go func() {
		const debounce = 200 * time.Millisecond
		var timer *time.Timer
		var timerCh <-chan time.Time

		for {
			select {
			case <-done:
				if timer != nil {
					timer.Stop()
				}
				return
			case ev, ok := <-watcher.Events:
				if !ok {
					return
				}
				if ev.Has(fsnotify.Create) && ev.Name == themesDir {
					_ = watcher.Add(themesDir)
				}
				if !isYAMLChange(ev) {
					continue
				}
				if timer == nil {
					timer = time.NewTimer(debounce)
					timerCh = timer.C
				} else {
					if !timer.Stop() {
						select {
						case <-timer.C:
						default:
						}
					}
					timer.Reset(debounce)
				}
			case _, ok := <-watcher.Errors:
				if !ok {
					return
				}
			case <-timerCh:
				timerCh = nil
				timer = nil
				onChange()
			}
		}
	}()

	return stop
}

func isYAMLChange(ev fsnotify.Event) bool {
	if ev.Op&(fsnotify.Write|fsnotify.Create|fsnotify.Remove|fsnotify.Rename) == 0 {
		return false
	}
	base := filepath.Base(ev.Name)
	if strings.HasPrefix(base, ".tmp-") {
		return false
	}
	ext := strings.ToLower(filepath.Ext(base))
	return ext == ".yaml" || ext == ".yml"
}
