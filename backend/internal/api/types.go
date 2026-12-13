package api

type VideoSummary struct {
	ID              string `json:"id"`
	Title           string `json:"title"`
	URL             string `json:"url"`
	Thumbnail       string `json:"thumbnail"`
	Channel         string `json:"channel"`
	ChannelURL      string `json:"channelUrl,omitempty"`
	DurationSeconds *int64 `json:"durationSeconds,omitempty"`
	ViewCount       *int64 `json:"viewCount,omitempty"`
	UploadDate      string `json:"uploadDate,omitempty"`
}

type SearchResponse struct {
	Query   string         `json:"query"`
	Results []VideoSummary `json:"results"`
}

type VideoTrack struct {
	Width  int      `json:"width"`
	Height int      `json:"height"`
	FPS    *float64 `json:"fps,omitempty"`
	Codec  string   `json:"codec"`
}

type AudioTrack struct {
	Codec       string   `json:"codec"`
	BitrateKbps *float64 `json:"bitrateKbps,omitempty"`
	SampleRate  *int     `json:"sampleRate,omitempty"`
}

type MediaFormat struct {
	ID                  string      `json:"id"`
	Kind                string      `json:"kind"`
	Ext                 string      `json:"ext"`
	BitrateKbps         *float64    `json:"bitrateKbps,omitempty"`
	FileSizeBytes       *int64      `json:"fileSizeBytes,omitempty"`
	FileSizeApproximate bool        `json:"fileSizeApproximate"`
	Video               *VideoTrack `json:"video,omitempty"`
	Audio               *AudioTrack `json:"audio,omitempty"`
}

type PlaybackOption struct {
	ID        string   `json:"id"`
	Label     string   `json:"label"`
	Height    int      `json:"height"`
	FPS       *float64 `json:"fps,omitempty"`
	Mode      string   `json:"mode"`
	Container string   `json:"container"`
}

type DownloadOption struct {
	ID                  string `json:"id"`
	Kind                string `json:"kind"`
	Label               string `json:"label"`
	Ext                 string `json:"ext"`
	FileSizeBytes       *int64 `json:"fileSizeBytes,omitempty"`
	FileSizeApproximate bool   `json:"fileSizeApproximate"`
}

type SubtitleTrack struct {
	ID        string `json:"id"`
	Language  string `json:"language"`
	Label     string `json:"label"`
	Automatic bool   `json:"automatic"`
}

type VideoDetails struct {
	VideoSummary
	Description string           `json:"description"`
	IsLive      bool             `json:"isLive"`
	Formats     []MediaFormat    `json:"formats"`
	Playback    []PlaybackOption `json:"playback"`
	Downloads   []DownloadOption `json:"downloads"`
	Subtitles   []SubtitleTrack  `json:"subtitles"`
}
