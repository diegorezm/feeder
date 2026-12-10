package main

import (
	"embed"
	"log"

	"github.com/diegorezm/feeder/internal/config"
	"github.com/diegorezm/feeder/internal/services"
	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	configDir, err := config.Dir()
	if err != nil {
		log.Fatalf("config dir: %v", err)
	}

	app := application.New(application.Options{
		Name:        "Feeder",
		Description: "Keyboard-first RSS reader",
		Services: []application.Service{
			application.NewService(services.NewConfigService(configDir)),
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
