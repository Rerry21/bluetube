package config

import (
	"fmt"
	"net"
	"os"
	"path/filepath"
)

type Config struct {
	Addr           string
	YtDlpPath      string
	FFmpegPath     string
	DenoPath       string
	DataDir        string
	AllowedOrigins []string
}

func Load() (Config, error) {
	cfg := Config{
		Addr:       envOr("BLUETUBE_ADDR", "127.0.0.1:8080"),
		YtDlpPath:  envOr("BLUETUBE_YTDLP", "yt-dlp"),
		FFmpegPath: envOr("BLUETUBE_FFMPEG", "ffmpeg"),
		DenoPath:   envOr("BLUETUBE_DENO", "deno"),
	}

	dataDir, err := filepath.Abs(envOr("BLUETUBE_DATA_DIR", "data"))
	if err != nil {
		return Config{}, fmt.Errorf("resolve data directory: %w", err)
	}
	cfg.DataDir = dataDir

	host, port, err := net.SplitHostPort(cfg.Addr)
	if err != nil {
		return Config{}, fmt.Errorf("invalid BLUETUBE_ADDR %q: %w", cfg.Addr, err)
	}
	if !isLoopback(host) {
		return Config{}, fmt.Errorf("BLUETUBE_ADDR must use a loopback host (127.0.0.1, localhost or ::1), got %q", host)
	}

	cfg.AllowedOrigins = []string{
		"http://localhost:5173",
		"http://127.0.0.1:5173",
		"http://localhost:" + port,
		"http://127.0.0.1:" + port,
	}

	return cfg, nil
}

func envOr(key, fallback string) string {
	if value, ok := os.LookupEnv(key); ok && value != "" {
		return value
	}
	return fallback
}

func isLoopback(host string) bool {
	if host == "localhost" {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func (c Config) DownloadsDir() string {
	return filepath.Join(c.DataDir, "downloads")
}

func (c Config) TempDir() string {
	return filepath.Join(c.DataDir, "tmp")
}
