package media

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os/exec"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"bluetube/internal/proc"
)

const (
	killWaitDelay      = 5 * time.Second
	stderrTailBytes    = 8 * 1024
	allowedProtocols   = "http,https,tls,tcp"
	fragmentedMP4Flags = "frag_keyframe+empty_moov+default_base_moof"
)

type Source struct {
	URL     string
	Headers map[string]string
}

type RemuxRequest struct {
	Video        Source
	Audio        Source
	Container    string
	StartSeconds float64
}

type ProcessError struct {
	Stderr string
	Err    error
}

func (e *ProcessError) Error() string {
	return fmt.Sprintf("ffmpeg failed: %v: %s", e.Err, strings.TrimSpace(e.Stderr))
}

func (e *ProcessError) Unwrap() error {
	return e.Err
}

func LooksExpired(err error) bool {
	var processErr *ProcessError
	if !errors.As(err, &processErr) {
		return false
	}
	return strings.Contains(processErr.Stderr, "403") || strings.Contains(processErr.Stderr, "410")
}

type FFmpeg struct {
	binary string
	logger *slog.Logger
}

func NewFFmpeg(binary string, logger *slog.Logger) *FFmpeg {
	return &FFmpeg{binary: binary, logger: logger}
}

type Stream struct {
	ContentType string

	cmd       *exec.Cmd
	stdout    io.ReadCloser
	stderr    *tailBuffer
	started   time.Time
	logger    *slog.Logger
	closeOnce sync.Once
	closeErr  error
}

func (s *Stream) Read(p []byte) (int, error) {
	return s.stdout.Read(p)
}

func (s *Stream) Close() error {
	s.closeOnce.Do(func() {
		err := s.cmd.Wait()
		s.logger.Info("ffmpeg finished",
			"duration", time.Since(s.started).Round(time.Millisecond),
			"ok", err == nil,
		)
		if err != nil {
			s.closeErr = &ProcessError{Stderr: s.stderr.String(), Err: err}
		}
	})
	return s.closeErr
}

func (f *FFmpeg) Remux(ctx context.Context, req RemuxRequest) (*Stream, error) {
	for _, src := range []Source{req.Video, req.Audio} {
		if !strings.HasPrefix(src.URL, "https://") && !strings.HasPrefix(src.URL, "http://") {
			return nil, fmt.Errorf("refusing non-HTTP media source")
		}
	}

	args := []string{"-hide_banner", "-loglevel", "error", "-nostdin"}
	args = append(args, inputArgs(req.Video, req.StartSeconds)...)
	args = append(args, inputArgs(req.Audio, req.StartSeconds)...)
	args = append(args, "-map", "0:v:0", "-map", "1:a:0", "-c", "copy")

	var contentType string
	switch req.Container {
	case "mp4":
		contentType = "video/mp4"
		args = append(args, "-f", "mp4", "-movflags", fragmentedMP4Flags)
	case "webm":
		contentType = "video/webm"
		args = append(args, "-f", "webm")
	default:
		return nil, fmt.Errorf("unsupported container %q", req.Container)
	}
	args = append(args, "pipe:1")

	cmd := exec.CommandContext(ctx, f.binary, args...)
	proc.Configure(cmd)
	cmd.WaitDelay = killWaitDelay
	stderr := &tailBuffer{limit: stderrTailBytes}
	cmd.Stderr = stderr

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, fmt.Errorf("ffmpeg stdout: %w", err)
	}
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("start ffmpeg: %w", err)
	}

	f.logger.Info("ffmpeg started", "container", req.Container, "start", req.StartSeconds)
	return &Stream{
		ContentType: contentType,
		cmd:         cmd,
		stdout:      stdout,
		stderr:      stderr,
		started:     time.Now(),
		logger:      f.logger,
	}, nil
}

func inputArgs(src Source, startSeconds float64) []string {
	args := []string{
		"-protocol_whitelist", allowedProtocols,
		"-reconnect", "1",
		"-reconnect_streamed", "1",
		"-reconnect_delay_max", "5",
	}
	if userAgent := clean(src.Headers["User-Agent"]); userAgent != "" {
		args = append(args, "-user_agent", userAgent)
	}
	if headers := headerBlock(src.Headers); headers != "" {
		args = append(args, "-headers", headers)
	}
	if startSeconds > 0 {
		args = append(args, "-ss", strconv.FormatFloat(startSeconds, 'f', 3, 64))
	}
	return append(args, "-i", src.URL)
}

func headerBlock(headers map[string]string) string {
	keys := make([]string, 0, len(headers))
	for key := range headers {
		if key != "User-Agent" {
			keys = append(keys, key)
		}
	}
	sort.Strings(keys)

	var block strings.Builder
	for _, key := range keys {
		block.WriteString(clean(key))
		block.WriteString(": ")
		block.WriteString(clean(headers[key]))
		block.WriteString("\r\n")
	}
	return block.String()
}

func clean(value string) string {
	return strings.NewReplacer("\r", "", "\n", "").Replace(value)
}

type tailBuffer struct {
	limit int
	data  []byte
}

func (b *tailBuffer) Write(p []byte) (int, error) {
	b.data = append(b.data, p...)
	if len(b.data) > b.limit {
		b.data = b.data[len(b.data)-b.limit:]
	}
	return len(p), nil
}

func (b *tailBuffer) String() string {
	return string(b.data)
}
