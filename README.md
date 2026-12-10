# Feeder

Keyboard-first RSS reader. Wails v3 (Go) + React 19 (React Compiler) + React Aria Components + Tailwind v4.

## Commands

```sh
wails3 dev               # desktop, hot reload
wails3 build             # desktop binary in bin/
wails3 task build:server # HTTP server mode (no GTK), bin/feeder-server, localhost:8080
```

## Configuration

`~/.config/feeder/` (override with `FEEDER_CONFIG_DIR`). Every file is optional.

```yaml
# config.yaml
theme: dark            # dark | light | name of themes/<name>.yaml

# themes/mine.yaml — keys become CSS variables (--<key>)
base: dark
colors:
  primary: "#8aadf4"

# reader.yaml — independent from the app theme
font_family: "Literata, serif"
font_size: 19
line_height: 1.75
max_width: 68          # ch
theme: app             # "app" or anything else to use `colors`
colors:
  foreground: "#e8e2d9"

# keybinds.yaml — overrides per action (see internal/config/defaults.go)
next-article: [j, down]
refresh: [r]
```
