package main

import (
	"embed"
	"log"
	"os"
	"sync"
	"time"

	"github.com/diegorezm/feeder/internal/config"
	"github.com/diegorezm/feeder/internal/db"
	"github.com/diegorezm/feeder/internal/services"
	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend/dist
var assets embed.FS

func init() {
	application.RegisterEvent[string]("feeds:updated")
	application.RegisterEvent[string]("config:changed")
}

func main() {
	configDir, err := config.Dir()
	if err != nil {
		log.Fatalf("config dir: %v", err)
	}
	_ = os.MkdirAll(configDir, 0o755)

	dbPath, err := db.DefaultPath()
	if err != nil {
		log.Fatalf("db path: %v", err)
	}
	store, err := db.Open(dbPath)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer func() { _ = store.Close() }()

	var app *application.App
	emit := func(name string) {
		if app != nil {
			app.Event.Emit(name, "")
		}
	}

	configSvc := services.NewConfigService(configDir)
	feedSvc := services.NewFeedService(store, func() { emit("feeds:updated") })

	app = application.New(application.Options{
		Name:        "Feeder",
		Description: "Keyboard-first RSS reader",
		Services: []application.Service{
			application.NewService(configSvc),
			application.NewService(feedSvc),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		// Used only when built with `-tags server` (task build:server).
		// WAILS_SERVER_HOST overrides Host (e.g. 0.0.0.0 in Docker).
		Server: application.ServerOptions{
			Host: "localhost",
			Port: 8080,
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// Reload settings when YAML files are edited outside the app, and update
	// the periodic feed sync interval accordingly.
	syncInterval := make(chan time.Duration, 1)
	reloadInterval := func() {
		if s, err := config.Load(configDir); err == nil {
			d := time.Duration(s.App.RefreshMinutes) * time.Minute
			select {
			case syncInterval <- d:
			default:
				select {
				case <-syncInterval:
				default:
				}
				syncInterval <- d
			}
		}
	}
	reloadInterval()

	stopWatch := services.WatchConfig(configDir, func() {
		reloadInterval()
		emit("config:changed")
	})
	defer stopWatch()

	stopSync := startAutoSync(feedSvc, syncInterval)
	defer stopSync()

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "Feeder",
		Width:            1400,
		Height:           900,
		BackgroundColour: application.NewRGB(29, 27, 26),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}

func startAutoSync(feedSvc *services.FeedService, updates <-chan time.Duration) (stop func()) {
	done := make(chan struct{})
	var once sync.Once
	stop = func() { once.Do(func() { close(done) }) }

	go func() {
		var ticker *time.Ticker
		var tickCh <-chan time.Time

		setInterval := func(d time.Duration) {
			if ticker != nil {
				ticker.Stop()
				ticker = nil
				tickCh = nil
			}
			if d > 0 {
				ticker = time.NewTicker(d)
				tickCh = ticker.C
			}
		}
		defer setInterval(0)

		for {
			select {
			case <-done:
				return
			case d := <-updates:
				setInterval(d)
			case <-tickCh:
				_, _ = feedSvc.SyncAll()
			}
		}
	}()

	return stop
}
