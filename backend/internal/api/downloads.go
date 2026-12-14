package api

import (
	"encoding/json"
	"errors"
	"mime"
	"net/http"
	"os"
	"regexp"
	"time"

	"bluetube/internal/catalog"
	"bluetube/internal/downloads"
	"bluetube/internal/ytdlp"
)

const maxDownloadRequestBytes = 4 * 1024

var downloadIDPattern = regexp.MustCompile(`^[a-f0-9]{24}$`)

func (s *Server) handleStartDownload(w http.ResponseWriter, r *http.Request) error {
	var body StartDownloadRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxDownloadRequestBytes))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&body); err != nil {
		return NewError(http.StatusBadRequest, CodeInvalidRequest, "Invalid download request.")
	}

	if !ytdlp.ValidVideoID(body.VideoID) {
		return NewError(http.StatusBadRequest, CodeInvalidVideoID, "That is not a valid YouTube video ID.")
	}

	info, err := s.videoInfo(r.Context(), body.VideoID)
	if err != nil {
		return mapYtdlpError(err)
	}

	option, ok := catalog.Build(info.Formats).FindDownload(body.OptionID)
	if !ok {
		return NewError(http.StatusBadRequest, CodeFormatUnsupported, "That download option isn't available for this video.")
	}

	snapshot := s.downloads.Start(downloads.Request{
		VideoID: info.ID,
		Title:   info.Title,
		Option:  option,
	})
	writeJSON(w, http.StatusAccepted, toDownloadJob(snapshot))
	return nil
}

func (s *Server) handleGetDownload(w http.ResponseWriter, r *http.Request) error {
	id, err := downloadID(r)
	if err != nil {
		return err
	}
	snapshot, err := s.downloads.Get(id)
	if err != nil {
		return mapDownloadError(err)
	}
	writeJSON(w, http.StatusOK, toDownloadJob(snapshot))
	return nil
}

func (s *Server) handleDeleteDownload(w http.ResponseWriter, r *http.Request) error {
	id, err := downloadID(r)
	if err != nil {
		return err
	}
	if err := s.downloads.Remove(id); err != nil {
		return mapDownloadError(err)
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (s *Server) handleDownloadFile(w http.ResponseWriter, r *http.Request) error {
	id, err := downloadID(r)
	if err != nil {
		return err
	}
	path, name, err := s.downloads.File(id)
	if err != nil {
		return mapDownloadError(err)
	}

	file, err := os.Open(path)
	if err != nil {
		return WrapError(http.StatusNotFound, CodeDownloadNotFound, "That file no longer exists.", err)
	}
	defer file.Close()

	stat, err := file.Stat()
	if err != nil {
		return WrapError(http.StatusInternalServerError, CodeInternal, "Couldn't read the file.", err)
	}

	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": name}))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	http.ServeContent(w, r, name, stat.ModTime(), file)
	return nil
}

func downloadID(r *http.Request) (string, error) {
	id := r.PathValue("id")
	if !downloadIDPattern.MatchString(id) {
		return "", NewError(http.StatusNotFound, CodeDownloadNotFound, "That download doesn't exist.")
	}
	return id, nil
}

func mapDownloadError(err error) error {
	switch {
	case errors.Is(err, downloads.ErrNotFound):
		return NewError(http.StatusNotFound, CodeDownloadNotFound, "That download doesn't exist.")
	case errors.Is(err, downloads.ErrNotFinished):
		return NewError(http.StatusConflict, CodeInvalidRequest, "That download isn't finished yet.")
	default:
		return err
	}
}

func toDownloadJob(snapshot downloads.Snapshot) DownloadJob {
	job := DownloadJob{
		ID:        snapshot.ID,
		VideoID:   snapshot.VideoID,
		Title:     snapshot.Title,
		OptionID:  snapshot.OptionID,
		Kind:      string(snapshot.Kind),
		Label:     snapshot.Label,
		CreatedAt: snapshot.CreatedAt.Format(time.RFC3339),
		Status:    string(snapshot.Status),
	}

	switch snapshot.Status {
	case downloads.StatusDownloading:
		p := snapshot.Progress
		job.Progress = &DownloadProgress{
			Percent:             roundTo(p.Percent, 1),
			DownloadedBytes:     optionalInt64(p.Downloaded),
			TotalBytes:          optionalInt64(p.Total),
			SpeedBytesPerSecond: optionalFloat(roundTo(p.Speed, 0)),
			EtaSeconds:          optionalInt64(p.ETASeconds),
		}
	case downloads.StatusCompleted:
		job.FileName = snapshot.FileName
		job.FileSizeBytes = optionalInt64(snapshot.FileSize)
	case downloads.StatusFailed:
		job.Error = downloadErrorInfo(snapshot.Err)
	}
	return job
}

func downloadErrorInfo(err error) *errorInfo {
	var apiErr *APIError
	if errors.As(mapYtdlpError(err), &apiErr) {
		return &errorInfo{Code: apiErr.Code, Message: apiErr.Message}
	}
	return &errorInfo{Code: CodeInternal, Message: "The download failed."}
}
