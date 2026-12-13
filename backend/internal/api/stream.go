package api

import (
	"context"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"regexp"
	"strconv"

	"bluetube/internal/catalog"
	"bluetube/internal/media"
	"bluetube/internal/ytdlp"
)

const (
	maxStartSeconds  = 24 * 60 * 60
	firstChunkSize   = 64 * 1024
	maxSourceRetries = 1
)

var (
	errSourceExpired = errors.New("media source expired")
	rangePattern     = regexp.MustCompile(`^bytes=\d*-\d*$`)
	proxiedHeaders   = []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "Last-Modified", "ETag"}
)

func (s *Server) handleStream(w http.ResponseWriter, r *http.Request) error {
	id := r.PathValue("id")
	if !ytdlp.ValidVideoID(id) {
		return NewError(http.StatusBadRequest, CodeInvalidVideoID, "That is not a valid YouTube video ID.")
	}
	optionID := r.URL.Query().Get("option")
	if optionID == "" {
		return NewError(http.StatusBadRequest, CodeInvalidRequest, "Missing playback option.")
	}
	start, err := parseStart(r.URL.Query().Get("start"))
	if err != nil {
		return err
	}

	for attempt := 0; ; attempt++ {
		info, err := s.videoInfo(r.Context(), id)
		if err != nil {
			return mapYtdlpError(err)
		}

		option, ok := catalog.Build(info.Formats).FindPlayback(optionID)
		if !ok {
			return NewError(http.StatusBadRequest, CodeFormatUnsupported, "That quality isn't available for this video.")
		}

		switch option.Mode {
		case catalog.ModeDirect:
			err = s.proxyDirect(w, r, info, option)
		default:
			err = s.streamRemux(w, r, info, option, start)
		}

		if errors.Is(err, errSourceExpired) && attempt < maxSourceRetries {
			s.logger.Info("stream URL expired, refreshing video info", "video", id)
			s.videos.Delete(id)
			continue
		}
		if errors.Is(err, errSourceExpired) {
			return NewError(http.StatusBadGateway, CodeUpstreamNetwork, "YouTube refused the stream.")
		}
		return err
	}
}

func parseStart(raw string) (float64, error) {
	if raw == "" {
		return 0, nil
	}
	start, err := strconv.ParseFloat(raw, 64)
	if err != nil || math.IsNaN(start) || math.IsInf(start, 0) || start < 0 || start > maxStartSeconds {
		return 0, NewError(http.StatusBadRequest, CodeInvalidRequest, "Invalid start time.")
	}
	return start, nil
}

func findFormat(info *ytdlp.VideoInfo, id string) (ytdlp.Format, bool) {
	for _, format := range info.Formats {
		if format.ID == id {
			return format, true
		}
	}
	return ytdlp.Format{}, false
}

func (s *Server) proxyDirect(w http.ResponseWriter, r *http.Request, info *ytdlp.VideoInfo, option catalog.PlaybackOption) error {
	format, ok := findFormat(info, option.VideoFormatID)
	if !ok {
		return NewError(http.StatusBadRequest, CodeFormatUnsupported, "That quality isn't available for this video.")
	}

	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, format.URL, nil)
	if err != nil {
		return WrapError(http.StatusInternalServerError, CodeInternal, "Couldn't build the stream request.", err)
	}
	for key, value := range format.Headers {
		req.Header.Set(key, value)
	}
	if byteRange := r.Header.Get("Range"); rangePattern.MatchString(byteRange) {
		req.Header.Set("Range", byteRange)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		if ctxErr := r.Context().Err(); ctxErr != nil {
			return ctxErr
		}
		return WrapError(http.StatusBadGateway, CodeUpstreamNetwork, "Couldn't reach YouTube.", err)
	}
	defer resp.Body.Close()

	switch {
	case resp.StatusCode == http.StatusForbidden || resp.StatusCode == http.StatusGone:
		return errSourceExpired
	case resp.StatusCode >= 400 && resp.StatusCode != http.StatusRequestedRangeNotSatisfiable:
		return WrapError(http.StatusBadGateway, CodeUpstreamNetwork, "YouTube refused the stream.",
			fmt.Errorf("upstream status %d", resp.StatusCode))
	}

	for _, header := range proxiedHeaders {
		if value := resp.Header.Get(header); value != "" {
			w.Header().Set(header, value)
		}
	}
	w.WriteHeader(resp.StatusCode)

	if _, err := io.Copy(w, resp.Body); err != nil && r.Context().Err() == nil {
		s.logger.Warn("direct stream interrupted", "video", info.ID, "err", err)
	}
	return nil
}

func (s *Server) streamRemux(w http.ResponseWriter, r *http.Request, info *ytdlp.VideoInfo, option catalog.PlaybackOption, start float64) error {
	video, videoOK := findFormat(info, option.VideoFormatID)
	audio, audioOK := findFormat(info, option.AudioFormatID)
	if !videoOK || !audioOK {
		return NewError(http.StatusBadRequest, CodeFormatUnsupported, "That quality isn't available for this video.")
	}

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	stream, err := s.ffmpeg.Remux(ctx, media.RemuxRequest{
		Video:        media.Source{URL: video.URL, Headers: video.Headers},
		Audio:        media.Source{URL: audio.URL, Headers: audio.Headers},
		Container:    option.Container,
		StartSeconds: start,
	})
	if err != nil {
		return WrapError(http.StatusInternalServerError, CodeMediaProcessingFailed, "Couldn't start FFmpeg.", err)
	}
	logCloseError := true
	defer func() {
		cancel()
		if err := stream.Close(); err != nil && logCloseError && r.Context().Err() == nil {
			s.logger.Warn("remux stream ended with an error", "video", info.ID, "err", err)
		}
	}()

	first := make([]byte, firstChunkSize)
	n, readErr := io.ReadAtLeast(stream, first, 1)
	if n == 0 {
		logCloseError = false
		cancel()
		closeErr := stream.Close()
		if ctxErr := r.Context().Err(); ctxErr != nil {
			return ctxErr
		}
		if media.LooksExpired(closeErr) {
			return errSourceExpired
		}
		return WrapError(http.StatusBadGateway, CodeMediaProcessingFailed, "Couldn't prepare this quality.",
			errors.Join(readErr, closeErr))
	}

	w.Header().Set("Content-Type", stream.ContentType)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)

	if _, err := w.Write(first[:n]); err != nil {
		return nil
	}
	if _, err := io.Copy(w, stream); err != nil && r.Context().Err() == nil {
		s.logger.Warn("remux stream interrupted", "video", info.ID, "err", err)
	}
	return nil
}
