package ytdlp

import (
	"context"
	"math"
	"sort"
	"strings"
)

type FormatKind string

const (
	KindCombined FormatKind = "combined"
	KindVideo    FormatKind = "video"
	KindAudio    FormatKind = "audio"
)

type Format struct {
	ID                 string
	Kind               FormatKind
	Ext                string
	Note               string
	Language           string
	LanguagePreference int
	Width              int
	Height             int
	FPS                float64
	VideoCodec         string
	AudioCodec         string
	BitrateKbps        float64
	AudioBitrateKbps   float64
	SampleRate         int
	FileSize           int64
	FileSizeApprox     bool
	URL                string
	Headers            map[string]string
}

type SubtitleTrack struct {
	ID        string
	Language  string
	Label     string
	Automatic bool
	URL       string
}

type VideoInfo struct {
	ID              string
	Title           string
	Description     string
	Channel         string
	ChannelURL      string
	Thumbnail       string
	UploadDate      string
	DurationSeconds *int64
	ViewCount       *int64
	IsLive          bool
	Formats         []Format
	Subtitles       []SubtitleTrack
}

type rawFormat struct {
	FormatID           string            `json:"format_id"`
	FormatNote         string            `json:"format_note"`
	Ext                string            `json:"ext"`
	Protocol           string            `json:"protocol"`
	URL                string            `json:"url"`
	VCodec             string            `json:"vcodec"`
	ACodec             string            `json:"acodec"`
	Width              *int              `json:"width"`
	Height             *int              `json:"height"`
	FPS                *float64          `json:"fps"`
	TBR                *float64          `json:"tbr"`
	ABR                *float64          `json:"abr"`
	ASR                *float64          `json:"asr"`
	FileSize           *float64          `json:"filesize"`
	FileSizeApprox     *float64          `json:"filesize_approx"`
	Language           string            `json:"language"`
	LanguagePreference *int              `json:"language_preference"`
	HTTPHeaders        map[string]string `json:"http_headers"`
}

type rawSubtitle struct {
	Ext  string `json:"ext"`
	URL  string `json:"url"`
	Name string `json:"name"`
}

type rawInfo struct {
	ID                string                   `json:"id"`
	Title             string                   `json:"title"`
	Description       string                   `json:"description"`
	Channel           string                   `json:"channel"`
	Uploader          string                   `json:"uploader"`
	ChannelURL        string                   `json:"channel_url"`
	Thumbnail         string                   `json:"thumbnail"`
	Duration          *float64                 `json:"duration"`
	ViewCount         *int64                   `json:"view_count"`
	UploadDate        string                   `json:"upload_date"`
	Timestamp         *int64                   `json:"timestamp"`
	IsLive            bool                     `json:"is_live"`
	LiveStatus        string                   `json:"live_status"`
	Language          string                   `json:"language"`
	Formats           []rawFormat              `json:"formats"`
	Subtitles         map[string][]rawSubtitle `json:"subtitles"`
	AutomaticCaptions map[string][]rawSubtitle `json:"automatic_captions"`
}

func (c *Client) Info(ctx context.Context, id string) (*VideoInfo, error) {
	var raw rawInfo
	err := c.runJSON(ctx, &raw,
		"--dump-single-json",
		"--no-playlist",
		"--",
		WatchURL(id),
	)
	if err != nil {
		return nil, err
	}
	return raw.toVideoInfo(), nil
}

func (r rawInfo) toVideoInfo() *VideoInfo {
	channel := r.Channel
	if channel == "" {
		channel = r.Uploader
	}
	thumbnail := r.Thumbnail
	if thumbnail == "" {
		thumbnail = "https://i.ytimg.com/vi/" + r.ID + "/hqdefault.jpg"
	}

	formats := make([]Format, 0, len(r.Formats))
	for _, raw := range r.Formats {
		if format, ok := raw.toFormat(); ok {
			formats = append(formats, format)
		}
	}

	return &VideoInfo{
		ID:              r.ID,
		Title:           r.Title,
		Description:     r.Description,
		Channel:         channel,
		ChannelURL:      r.ChannelURL,
		Thumbnail:       thumbnail,
		UploadDate:      isoDate(r.UploadDate, r.Timestamp),
		DurationSeconds: roundSeconds(r.Duration),
		ViewCount:       r.ViewCount,
		IsLive:          r.IsLive || r.LiveStatus == "is_live",
		Formats:         formats,
		Subtitles:       buildSubtitles(r.Subtitles, r.AutomaticCaptions, r.Language),
	}
}

func (f rawFormat) toFormat() (Format, bool) {
	if f.Protocol != "https" && f.Protocol != "http" {
		return Format{}, false
	}

	hasVideo := f.VCodec != "" && f.VCodec != "none"
	hasAudio := f.ACodec != "" && f.ACodec != "none"

	var kind FormatKind
	switch {
	case hasVideo && hasAudio:
		kind = KindCombined
	case hasVideo:
		kind = KindVideo
	case hasAudio:
		kind = KindAudio
	default:
		return Format{}, false
	}

	format := Format{
		ID:                 f.FormatID,
		Kind:               kind,
		Ext:                f.Ext,
		Note:               f.FormatNote,
		Language:           f.Language,
		LanguagePreference: derefInt(f.LanguagePreference),
		Width:              derefInt(f.Width),
		Height:             derefInt(f.Height),
		FPS:                derefFloat(f.FPS),
		BitrateKbps:        derefFloat(f.TBR),
		AudioBitrateKbps:   derefFloat(f.ABR),
		SampleRate:         int(derefFloat(f.ASR)),
		URL:                f.URL,
		Headers:            f.HTTPHeaders,
	}
	if hasVideo {
		format.VideoCodec = f.VCodec
	}
	if hasAudio {
		format.AudioCodec = f.ACodec
	}

	switch {
	case f.FileSize != nil:
		format.FileSize = int64(math.Round(*f.FileSize))
	case f.FileSizeApprox != nil:
		format.FileSize = int64(math.Round(*f.FileSizeApprox))
		format.FileSizeApprox = true
	}

	return format, true
}

func buildSubtitles(manual, automatic map[string][]rawSubtitle, videoLanguage string) []SubtitleTrack {
	tracks := make([]SubtitleTrack, 0)

	for lang, entries := range manual {
		if lang == "live_chat" {
			continue
		}
		if entry, ok := pickVTT(entries); ok {
			tracks = append(tracks, SubtitleTrack{
				ID:       lang,
				Language: lang,
				Label:    labelOr(entry.Name, lang),
				URL:      entry.URL,
			})
		}
	}

	for _, lang := range originalAutoLanguages(automatic, videoLanguage) {
		key := lang
		if _, ok := automatic[lang+"-orig"]; ok {
			key = lang + "-orig"
		}
		if entry, ok := pickVTT(automatic[key]); ok {
			label := strings.TrimSuffix(labelOr(entry.Name, lang), " (Original)")
			tracks = append(tracks, SubtitleTrack{
				ID:        lang + "-auto",
				Language:  lang,
				Label:     label + " (auto-generated)",
				Automatic: true,
				URL:       entry.URL,
			})
		}
	}

	sort.SliceStable(tracks, func(i, j int) bool {
		if tracks[i].Automatic != tracks[j].Automatic {
			return !tracks[i].Automatic
		}
		return tracks[i].Label < tracks[j].Label
	})
	return tracks
}

func originalAutoLanguages(automatic map[string][]rawSubtitle, videoLanguage string) []string {
	var languages []string
	for key := range automatic {
		if lang, ok := strings.CutSuffix(key, "-orig"); ok {
			languages = append(languages, lang)
		}
	}
	if len(languages) == 0 && videoLanguage != "" {
		if _, ok := automatic[videoLanguage]; ok {
			languages = append(languages, videoLanguage)
		}
	}
	sort.Strings(languages)
	return languages
}

func pickVTT(entries []rawSubtitle) (rawSubtitle, bool) {
	for _, entry := range entries {
		if entry.Ext == "vtt" && entry.URL != "" {
			return entry, true
		}
	}
	return rawSubtitle{}, false
}

func labelOr(name, fallback string) string {
	if strings.TrimSpace(name) == "" {
		return fallback
	}
	return name
}

func derefInt(value *int) int {
	if value == nil {
		return 0
	}
	return *value
}

func derefFloat(value *float64) float64 {
	if value == nil {
		return 0
	}
	return *value
}
