package api

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"bluetube/internal/config"
	"bluetube/internal/ytdlp"
)

type handlerFunc func(w http.ResponseWriter, r *http.Request) error

type Server struct {
	cfg    config.Config
	logger *slog.Logger
	mux    *http.ServeMux
	ytdlp  *ytdlp.Client
}

func NewServer(cfg config.Config, logger *slog.Logger) *Server {
	s := &Server{
		cfg:    cfg,
		logger: logger,
		mux:    http.NewServeMux(),
		ytdlp:  ytdlp.New(cfg.YtDlpPath, logger),
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /api/health", s.handle(s.handleHealth))
	s.mux.HandleFunc("GET /api/search", s.handle(s.handleSearch))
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
