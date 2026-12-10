package services

import (
	"github.com/diegorezm/feeder/internal/config"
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
