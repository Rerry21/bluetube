package api

import (
	"context"
	"errors"
	"net/http"
	"os/exec"
	"strings"
	"time"
)

const toolCheckTimeout = 10 * time.Second

type toolStatus struct {
	OK      bool   `json:"ok"`
	Version string `json:"version,omitempty"`
	Error   string `json:"error,omitempty"`
}

type healthResponse struct {
	OK        bool       `json:"ok"`
	YtDlp     toolStatus `json:"ytDlp"`
	FFmpeg    toolStatus `json:"ffmpeg"`
	JSRuntime toolStatus `json:"jsRuntime"`
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) error {
	ctx := r.Context()

	ytDlp := checkTool(ctx, s.cfg.YtDlpPath, "--version")
	ffmpeg := checkTool(ctx, s.cfg.FFmpegPath, "-version")
	deno := checkTool(ctx, s.cfg.DenoPath, "--version")

	writeJSON(w, http.StatusOK, healthResponse{
		OK:        ytDlp.OK && ffmpeg.OK,
		YtDlp:     ytDlp,
		FFmpeg:    ffmpeg,
		JSRuntime: deno,
	})
	return nil
}

func checkTool(parent context.Context, binary string, args ...string) toolStatus {
	ctx, cancel := context.WithTimeout(parent, toolCheckTimeout)
	defer cancel()

	output, err := exec.CommandContext(ctx, binary, args...).Output()
	if err != nil {
		return toolStatus{Error: describeExecError(ctx, err)}
	}
	return toolStatus{OK: true, Version: firstLine(string(output))}
}

func describeExecError(ctx context.Context, err error) string {
	switch {
	case errors.Is(err, exec.ErrNotFound):
		return "not found on PATH"
	case errors.Is(err, exec.ErrDot):
		return "found only in the current folder, which Go refuses to run"
	case errors.Is(ctx.Err(), context.DeadlineExceeded):
		return "timed out"
	default:
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			return "exited with an error"
		}
		return "could not be started"
	}
}

func firstLine(text string) string {
	line, _, _ := strings.Cut(strings.TrimSpace(text), "\n")
	line, _, _ = strings.Cut(line, " Copyright")
	return strings.TrimSpace(line)
}
