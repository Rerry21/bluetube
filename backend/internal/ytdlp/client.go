package ytdlp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"os/exec"
	"regexp"
	"time"

	"bluetube/internal/proc"
)

const (
	defaultTimeout = 60 * time.Second
	killWaitDelay  = 5 * time.Second
)

var videoIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)

func ValidVideoID(id string) bool {
	return videoIDPattern.MatchString(id)
}

type Client struct {
	binary  string
	timeout time.Duration
	logger  *slog.Logger
}

func New(binary string, logger *slog.Logger) *Client {
	return &Client{binary: binary, timeout: defaultTimeout, logger: logger}
}

func (c *Client) runJSON(parent context.Context, target any, args ...string) error {
	stdout, err := c.run(parent, args...)
	if err != nil {
		return err
	}
	if err := json.Unmarshal(stdout, target); err != nil {
		return &Error{Kind: KindBadOutput, Message: "could not parse yt-dlp output", Err: err}
	}
	return nil
}

func (c *Client) run(parent context.Context, args ...string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(parent, c.timeout)
	defer cancel()

	fullArgs := append([]string{"--ignore-config", "--no-progress"}, args...)
	cmd := exec.CommandContext(ctx, c.binary, fullArgs...)
	proc.Configure(cmd)
	cmd.WaitDelay = killWaitDelay

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	start := time.Now()
	err := cmd.Run()
	c.logger.Info("yt-dlp finished",
		"args", args,
		"duration", time.Since(start).Round(time.Millisecond),
		"ok", err == nil,
	)

	if err == nil {
		return stdout.Bytes(), nil
	}

	if parentErr := parent.Err(); parentErr != nil {
		return nil, parentErr
	}

	errText := stderr.String()
	switch {
	case errors.Is(err, exec.ErrNotFound), errors.Is(err, exec.ErrDot):
		return nil, &Error{Kind: KindNotInstalled, Message: "yt-dlp is not installed or not on PATH", Err: err}
	case errors.Is(ctx.Err(), context.DeadlineExceeded):
		return nil, &Error{Kind: KindTimeout, Message: "yt-dlp took too long", Stderr: errText, Err: err}
	}

	return nil, &Error{
		Kind:    classifyStderr(errText),
		Message: firstErrorLine(errText),
		Stderr:  errText,
		Err:     err,
	}
}
