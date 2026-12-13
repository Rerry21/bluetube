package api

import (
	"fmt"
	"io"
	"net/http"
	"strings"

	"bluetube/internal/ytdlp"
)

const maxSubtitleBytes = 5 << 20

func (s *Server) handleSubtitles(w http.ResponseWriter, r *http.Request) error {
	id := r.PathValue("id")
	if !ytdlp.ValidVideoID(id) {
		return NewError(http.StatusBadRequest, CodeInvalidVideoID, "That is not a valid YouTube video ID.")
	}

	info, err := s.videoInfo(r.Context(), id)
	if err != nil {
		return mapYtdlpError(err)
	}

	track, ok := findSubtitle(info, r.PathValue("track"))
	if !ok || !strings.HasPrefix(track.URL, "https://") {
		return NewError(http.StatusNotFound, CodeSubtitleUnavailable, "Those subtitles aren't available.")
	}

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, track.URL, nil)
	if err != nil {
		return WrapError(http.StatusInternalServerError, CodeInternal, "Couldn't build the subtitle request.", err)
	}
	resp, err := s.httpClient.Do(req)
	if err != nil {
		if ctxErr := r.Context().Err(); ctxErr != nil {
			return ctxErr
		}
		return WrapError(http.StatusBadGateway, CodeSubtitleUnavailable, "Couldn't download the subtitles.", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return WrapError(http.StatusBadGateway, CodeSubtitleUnavailable, "Couldn't download the subtitles.",
			fmt.Errorf("upstream status %d", resp.StatusCode))
	}

	w.Header().Set("Content-Type", "text/vtt; charset=utf-8")
	w.Header().Set("Cache-Control", "private, max-age=600")
	w.WriteHeader(http.StatusOK)
	if _, err := io.Copy(w, io.LimitReader(resp.Body, maxSubtitleBytes)); err != nil && r.Context().Err() == nil {
		s.logger.Warn("subtitle copy interrupted", "video", id, "err", err)
	}
	return nil
}

func findSubtitle(info *ytdlp.VideoInfo, id string) (ytdlp.SubtitleTrack, bool) {
	for _, track := range info.Subtitles {
		if track.ID == id {
			return track, true
		}
	}
	return ytdlp.SubtitleTrack{}, false
}
