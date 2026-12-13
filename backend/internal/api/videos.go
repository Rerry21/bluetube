package api

import (
	"context"
	"math"
	"net/http"

	"bluetube/internal/catalog"
	"bluetube/internal/ytdlp"
)

func (s *Server) handleVideo(w http.ResponseWriter, r *http.Request) error {
	id := r.PathValue("id")
	if !ytdlp.ValidVideoID(id) {
		return NewError(http.StatusBadRequest, CodeInvalidVideoID, "That is not a valid YouTube video ID.")
	}

	info, err := s.videoInfo(r.Context(), id)
	if err != nil {
		return mapYtdlpError(err)
	}

	writeJSON(w, http.StatusOK, toVideoDetails(info, catalog.Build(info.Formats)))
	return nil
}

func (s *Server) videoInfo(ctx context.Context, id string) (*ytdlp.VideoInfo, error) {
	if info, ok := s.videos.Get(id); ok {
		return info, nil
	}
	info, err := s.ytdlp.Info(ctx, id)
	if err != nil {
		return nil, err
	}
	s.videos.Set(id, info)
	return info, nil
}

func toVideoDetails(info *ytdlp.VideoInfo, cat catalog.Catalog) VideoDetails {
	formats := make([]MediaFormat, 0, len(info.Formats))
	for _, format := range info.Formats {
		formats = append(formats, toMediaFormat(format))
	}

	playback := make([]PlaybackOption, 0, len(cat.Playback))
	for _, option := range cat.Playback {
		playback = append(playback, PlaybackOption{
			ID:        option.ID,
			Label:     option.Label,
			Height:    option.Height,
			FPS:       optionalFloat(option.FPS),
			Mode:      string(option.Mode),
			Container: option.Container,
		})
	}

	downloads := make([]DownloadOption, 0, len(cat.Downloads))
	for _, option := range cat.Downloads {
		downloads = append(downloads, DownloadOption{
			ID:                  option.ID,
			Kind:                string(option.Kind),
			Label:               option.Label,
			Ext:                 option.Ext,
			FileSizeBytes:       optionalInt64(option.FileSize),
			FileSizeApproximate: option.FileSizeApprox,
		})
	}

	subtitles := make([]SubtitleTrack, 0, len(info.Subtitles))
	for _, track := range info.Subtitles {
		subtitles = append(subtitles, SubtitleTrack{
			ID:        track.ID,
			Language:  track.Language,
			Label:     track.Label,
			Automatic: track.Automatic,
		})
	}

	return VideoDetails{
		VideoSummary: VideoSummary{
			ID:              info.ID,
			Title:           info.Title,
			URL:             ytdlp.WatchURL(info.ID),
			Thumbnail:       info.Thumbnail,
			Channel:         info.Channel,
			ChannelURL:      info.ChannelURL,
			DurationSeconds: info.DurationSeconds,
			ViewCount:       info.ViewCount,
			UploadDate:      info.UploadDate,
		},
		Description: info.Description,
		IsLive:      info.IsLive,
		Formats:     formats,
		Playback:    playback,
		Downloads:   downloads,
		Subtitles:   subtitles,
	}
}

func toMediaFormat(format ytdlp.Format) MediaFormat {
	result := MediaFormat{
		ID:                  format.ID,
		Kind:                string(format.Kind),
		Ext:                 format.Ext,
		BitrateKbps:         optionalFloat(roundTo(format.BitrateKbps, 1)),
		FileSizeBytes:       optionalInt64(format.FileSize),
		FileSizeApproximate: format.FileSizeApprox,
	}
	if format.VideoCodec != "" {
		result.Video = &VideoTrack{
			Width:  format.Width,
			Height: format.Height,
			FPS:    optionalFloat(format.FPS),
			Codec:  format.VideoCodec,
		}
	}
	if format.AudioCodec != "" {
		result.Audio = &AudioTrack{
			Codec:       format.AudioCodec,
			BitrateKbps: optionalFloat(roundTo(format.AudioBitrateKbps, 0)),
			SampleRate:  optionalInt(format.SampleRate),
		}
	}
	return result
}

func optionalFloat(value float64) *float64 {
	if value <= 0 {
		return nil
	}
	return &value
}

func optionalInt(value int) *int {
	if value <= 0 {
		return nil
	}
	return &value
}

func optionalInt64(value int64) *int64 {
	if value <= 0 {
		return nil
	}
	return &value
}

func roundTo(value float64, decimals int) float64 {
	factor := math.Pow(10, float64(decimals))
	return math.Round(value*factor) / factor
}
