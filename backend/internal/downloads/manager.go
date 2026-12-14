package downloads

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"bluetube/internal/catalog"
	"bluetube/internal/proc"
	"bluetube/internal/ytdlp"
)

type Status string

const (
	StatusQueued      Status = "queued"
	StatusDownloading Status = "downloading"
	StatusProcessing  Status = "processing"
	StatusCompleted   Status = "completed"
	StatusFailed      Status = "failed"
	StatusCancelled   Status = "cancelled"
)

var (
	ErrNotFound    = errors.New("download not found")
	ErrNotFinished = errors.New("download not finished")
)

const (
	maxOutputTail  = 64
	killWaitDelay  = 5 * time.Second
	defaultTimeout = 3 * time.Hour
)

type Config struct {
	YtDlpPath     string
	FFmpegPath    string
	DownloadsDir  string
	TempDir       string
	MaxConcurrent int
}

type Request struct {
	VideoID string
	Title   string
	Option  catalog.DownloadOption
}

type Progress struct {
	Percent    float64
	Downloaded int64
	Total      int64
	Speed      float64
	ETASeconds int64
}

type Snapshot struct {
	ID        string
	VideoID   string
	Title     string
	OptionID  string
	Kind      catalog.DownloadKind
	Label     string
	CreatedAt time.Time
	Status    Status
	Progress  Progress
	FileName  string
	FileSize  int64
	Err       error
}

type job struct {
	id        string
	req       Request
	createdAt time.Time
	status    Status
	progress  Progress
	fileName  string
	filePath  string
	fileSize  int64
	err       error
	cancel    context.CancelFunc
	done      chan struct{}
}

type Manager struct {
	cfg    Config
	logger *slog.Logger
	slots  chan struct{}

	mu   sync.Mutex
	jobs map[string]*job
}

func NewManager(cfg Config, logger *slog.Logger) (*Manager, error) {
	if cfg.MaxConcurrent < 1 {
		cfg.MaxConcurrent = 1
	}
	for _, dir := range []string{cfg.TempDir, cfg.DownloadsDir} {
		if err := resetDir(dir); err != nil {
			return nil, fmt.Errorf("prepare %s: %w", dir, err)
		}
	}
	return &Manager{
		cfg:    cfg,
		logger: logger,
		slots:  make(chan struct{}, cfg.MaxConcurrent),
		jobs:   make(map[string]*job),
	}, nil
}

func (m *Manager) Start(req Request) Snapshot {
	ctx, cancel := context.WithTimeout(context.Background(), defaultTimeout)
	j := &job{
		id:        newID(),
		req:       req,
		createdAt: time.Now().UTC(),
		status:    StatusQueued,
		cancel:    cancel,
		done:      make(chan struct{}),
	}

	m.mu.Lock()
	m.jobs[j.id] = j
	snapshot := j.snapshot()
	m.mu.Unlock()

	go m.run(ctx, j)
	return snapshot
}

func (m *Manager) Get(id string) (Snapshot, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[id]
	if !ok {
		return Snapshot{}, ErrNotFound
	}
	return j.snapshot(), nil
}

func (m *Manager) Remove(id string) error {
	m.mu.Lock()
	j, ok := m.jobs[id]
	if !ok {
		m.mu.Unlock()
		return ErrNotFound
	}
	active := isActive(j.status)
	if !active {
		delete(m.jobs, id)
	}
	path := j.filePath
	m.mu.Unlock()

	if active {
		j.cancel()
		<-j.done
		return nil
	}
	if path != "" {
		if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
			return fmt.Errorf("remove downloaded file: %w", err)
		}
	}
	return nil
}

func (m *Manager) File(id string) (path, name string, err error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[id]
	if !ok {
		return "", "", ErrNotFound
	}
	if j.status != StatusCompleted {
		return "", "", ErrNotFinished
	}
	return j.filePath, j.fileName, nil
}

func (m *Manager) run(ctx context.Context, j *job) {
	defer close(j.done)
	defer j.cancel()

	jobDir := filepath.Join(m.cfg.TempDir, j.id)
	defer func() {
		if err := removeAllWithRetry(jobDir); err != nil {
			m.logger.Warn("could not clean download temp folder", "job", j.id, "err", err)
		}
	}()

	select {
	case m.slots <- struct{}{}:
		defer func() { <-m.slots }()
	case <-ctx.Done():
		m.finish(j, ctx.Err(), "", 0)
		return
	}

	if err := os.MkdirAll(jobDir, 0o750); err != nil {
		m.finish(j, err, "", 0)
		return
	}

	output, err := m.download(ctx, j, jobDir)
	if err != nil {
		m.finish(j, err, "", 0)
		return
	}

	finalPath, size, err := m.moveToDownloads(j, output)
	m.finish(j, err, finalPath, size)
}

func (m *Manager) download(ctx context.Context, j *job, jobDir string) (string, error) {
	option := j.req.Option
	args := []string{
		"--ignore-config",
		"--no-playlist",
		"--quiet",
		"--progress",
		"--newline",
		"--no-mtime",
		"--progress-template", progressTemplate,
		"-o", filepath.Join(jobDir, "media.%(ext)s"),
	}
	if option.Kind == catalog.DownloadAudio {
		args = append(args, "-f", option.AudioFormatID, "-x", "--audio-format", option.Ext)
	} else {
		args = append(args, "-f", option.VideoFormatID+"+"+option.AudioFormatID, "--merge-output-format", option.Ext)
	}
	if strings.ContainsAny(m.cfg.FFmpegPath, `/\`) {
		args = append(args, "--ffmpeg-location", m.cfg.FFmpegPath)
	}
	args = append(args, "--", ytdlp.WatchURL(j.req.VideoID))

	cmd := exec.CommandContext(ctx, m.cfg.YtDlpPath, args...)
	proc.Configure(cmd)
	cmd.WaitDelay = killWaitDelay

	reader, writer := io.Pipe()
	cmd.Stdout = writer
	cmd.Stderr = writer

	if err := cmd.Start(); err != nil {
		return "", err
	}
	m.logger.Info("download started", "job", j.id, "video", j.req.VideoID, "option", option.ID)

	waitErr := make(chan error, 1)
	go func() {
		err := cmd.Wait()
		writer.Close()
		waitErr <- err
	}()

	tail := m.consumeOutput(j, reader)
	if err := <-waitErr; err != nil {
		if ctxErr := ctx.Err(); ctxErr != nil {
			return "", ctxErr
		}
		text := strings.Join(tail, "\n")
		return "", &ytdlp.Error{
			Kind:    ytdlp.ClassifyOutput(text),
			Message: ytdlp.FirstErrorLine(text),
			Stderr:  text,
			Err:     err,
		}
	}
	return findOutput(jobDir)
}

func (m *Manager) consumeOutput(j *job, reader io.Reader) []string {
	expectedParts := 2
	if j.req.Option.Kind == catalog.DownloadAudio {
		expectedParts = 1
	}
	progress := &tracker{expectedTotal: j.req.Option.FileSize}
	var tail []string

	scanner := bufio.NewScanner(reader)
	scanner.Buffer(make([]byte, 64*1024), 1024*1024)
	for scanner.Scan() {
		line := scanner.Text()
		parsed, ok := parseProgressLine(line)
		if !ok {
			tail = append(tail, line)
			if len(tail) > maxOutputTail {
				tail = tail[1:]
			}
			continue
		}

		progress.apply(parsed)
		snapshot := progress.progress()
		status := StatusDownloading
		if progress.finishedParts() >= expectedParts {
			status = StatusProcessing
		}

		m.mu.Lock()
		if isActive(j.status) {
			j.status = status
			j.progress = snapshot
		}
		m.mu.Unlock()
	}
	_, _ = io.Copy(io.Discard, reader)
	return tail
}

func (m *Manager) moveToDownloads(j *job, output string) (string, int64, error) {
	m.mu.Lock()
	j.status = StatusProcessing
	m.mu.Unlock()

	ext := strings.TrimPrefix(filepath.Ext(output), ".")
	name := finalFileName(j.req.Title, j.req.Option.Label, ext)
	target := uniquePath(m.cfg.DownloadsDir, name)
	if !isInside(m.cfg.DownloadsDir, target) {
		return "", 0, errors.New("refusing to write outside the downloads folder")
	}

	if err := os.Rename(output, target); err != nil {
		return "", 0, fmt.Errorf("move download: %w", err)
	}
	info, err := os.Stat(target)
	if err != nil {
		return "", 0, err
	}
	return target, info.Size(), nil
}

func (m *Manager) finish(j *job, err error, path string, size int64) {
	m.mu.Lock()
	defer m.mu.Unlock()

	switch {
	case err == nil:
		j.status = StatusCompleted
		j.filePath = path
		j.fileName = filepath.Base(path)
		j.fileSize = size
		j.progress.Percent = 100
	case errors.Is(err, context.Canceled):
		j.status = StatusCancelled
	default:
		j.status = StatusFailed
		j.err = err
	}

	m.logger.Info("download finished", "job", j.id, "status", j.status, "err", err)
}

func (j *job) snapshot() Snapshot {
	return Snapshot{
		ID:        j.id,
		VideoID:   j.req.VideoID,
		Title:     j.req.Title,
		OptionID:  j.req.Option.ID,
		Kind:      j.req.Option.Kind,
		Label:     j.req.Option.Label,
		CreatedAt: j.createdAt,
		Status:    j.status,
		Progress:  j.progress,
		FileName:  j.fileName,
		FileSize:  j.fileSize,
		Err:       j.err,
	}
}

func isActive(status Status) bool {
	return status == StatusQueued || status == StatusDownloading || status == StatusProcessing
}

func newID() string {
	buf := make([]byte, 12)
	if _, err := rand.Read(buf); err != nil {
		panic(err)
	}
	return hex.EncodeToString(buf)
}
