package api

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"bluetube/internal/cache"
	"bluetube/internal/config"
	"bluetube/internal/media"
	"bluetube/internal/ytdlp"
)

const (
	videoCacheTTL   = 20 * time.Minute
	videoCacheLimit = 100
)

type handlerFunc func(w http.ResponseWriter, r *http.Request) error

type Server struct {
	cfg        config.Config
	logger     *slog.Logger
	mux        *http.ServeMux
	ytdlp      *ytdlp.Client
	videos     *cache.Cache[string, *ytdlp.VideoInfo]
	ffmpeg     *media.FFmpeg
	httpClient *http.Client
}

func NewServer(cfg config.Config, logger *slog.Logger) *Server {
	s := &Server{
		cfg:        cfg,
		logger:     logger,
		mux:        http.NewServeMux(),
		ytdlp:      ytdlp.New(cfg.YtDlpPath, logger),
		videos:     cache.New[string, *ytdlp.VideoInfo](videoCacheTTL, videoCacheLimit),
		ffmpeg:     media.NewFFmpeg(cfg.FFmpegPath, logger),
		httpClient: newUpstreamClient(),
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /api/health", s.handle(s.handleHealth))
	s.mux.HandleFunc("GET /api/search", s.handle(s.handleSearch))
	s.mux.HandleFunc("GET /api/video/{id}", s.handle(s.handleVideo))
	s.mux.HandleFunc("GET /api/videos/{id}/stream", s.handle(s.handleStream))
	s.mux.HandleFunc("GET /api/videos/{id}/subtitles/{track}", s.handle(s.handleSubtitles))
	s.mux.HandleFunc("/api/", s.handle(func(w http.ResponseWriter, r *http.Request) error {
		return errNotFound()
	}))
}

func (s *Server) Handler() http.Handler {
	return s.recoverPanics(s.logRequests(s.checkOrigin(s.mux)))
}

func (s *Server) handle(h handlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		err := h(w, r)
		if err == nil {
			return
		}
		if errors.Is(err, context.Canceled) {
			s.logger.Info("request cancelled by client", "path", r.URL.Path)
			return
		}
		writeError(w, r, err)
	}
}

func newUpstreamClient() *http.Client {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.ResponseHeaderTimeout = 20 * time.Second
	return &http.Client{Transport: transport}
}
