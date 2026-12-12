package api

import (
	"log/slog"
	"net/http"

	"bluetube/internal/config"
)

type handlerFunc func(w http.ResponseWriter, r *http.Request) error

type Server struct {
	cfg    config.Config
	logger *slog.Logger
	mux    *http.ServeMux
}

func NewServer(cfg config.Config, logger *slog.Logger) *Server {
	s := &Server{
		cfg:    cfg,
		logger: logger,
		mux:    http.NewServeMux(),
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /api/health", s.handle(s.handleHealth))
	s.mux.HandleFunc("/api/", s.handle(func(w http.ResponseWriter, r *http.Request) error {
		return errNotFound()
	}))
}

func (s *Server) Handler() http.Handler {
	return s.recoverPanics(s.logRequests(s.checkOrigin(s.mux)))
}

func (s *Server) handle(h handlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := h(w, r); err != nil {
			writeError(w, r, err)
		}
	}
}