package catalog

import (
	"fmt"
	"math"
	"sort"
	"strings"

	"bluetube/internal/ytdlp"
)

type PlaybackMode string

const (
	ModeDirect PlaybackMode = "direct"
	ModeRemux  PlaybackMode = "remux"
)

type PlaybackOption struct {
	ID            string
	Label         string
	Height        int
	FPS           float64
	Mode          PlaybackMode
	Container     string
	VideoFormatID string
	AudioFormatID string
}

type DownloadKind string

const (
	DownloadVideo DownloadKind = "video"
	DownloadAudio DownloadKind = "audio"
)

type DownloadOption struct {
	ID             string
	Kind           DownloadKind
	Label          string
	Ext            string
	FileSize       int64
	FileSizeApprox bool
	VideoFormatID  string
	AudioFormatID  string
}

type Catalog struct {
	Playback  []PlaybackOption
	Downloads []DownloadOption
}

func Build(formats []ytdlp.Format) Catalog {
	return Catalog{
		Playback:  buildPlayback(formats),
		Downloads: buildDownloads(formats),
	}
}

func (c Catalog) FindPlayback(id string) (PlaybackOption, bool) {
	for _, option := range c.Playback {
		if option.ID == id {
			return option, true
		}
	}
	return PlaybackOption{}, false
}

func (c Catalog) FindDownload(id string) (DownloadOption, bool) {
	for _, option := range c.Downloads {
		if option.ID == id {
			return option, true
		}
	}
	return DownloadOption{}, false
}

func codecFamily(codec string) string {
	family, _, _ := strings.Cut(strings.ToLower(codec), ".")
	if family == "vp9" {
		return "vp09"
	}
	return family
}

func containerFor(video ytdlp.Format) (string, bool) {
	switch {
	case video.Ext == "mp4" && codecFamily(video.VideoCodec) == "avc1":
		return "mp4", true
	case video.Ext == "webm" && codecFamily(video.VideoCodec) == "vp09":
		return "webm", true
	default:
		return "", false
	}
}

func bestAudio(formats []ytdlp.Format, container string) (ytdlp.Format, bool) {
	var best ytdlp.Format
	found := false
	for _, format := range formats {
		if format.Kind != ytdlp.KindAudio || !audioFits(format, container) {
			continue
		}
		if !found || betterAudio(format, best) {
			best, found = format, true
		}
	}
	return best, found
}

func audioFits(audio ytdlp.Format, container string) bool {
	family := codecFamily(audio.AudioCodec)
	switch container {
	case "mp4":
		return audio.Ext == "m4a" && family == "mp4a"
	case "webm":
		return audio.Ext == "webm" && family == "opus"
	default:
		return false
	}
}

func betterAudio(a, b ytdlp.Format) bool {
	if a.LanguagePreference != b.LanguagePreference {
		return a.LanguagePreference > b.LanguagePreference
	}
	return a.AudioBitrateKbps > b.AudioBitrateKbps
}

func videoRank(format ytdlp.Format) int {
	switch codecFamily(format.VideoCodec) {
	case "avc1":
		return 3
	case "vp09":
		return 2
	case "av01":
		return 1
	default:
		return 0
	}
}

func betterVideo(a, b ytdlp.Format) bool {
	if videoRank(a) != videoRank(b) {
		return videoRank(a) > videoRank(b)
	}
	if a.FPS != b.FPS {
		return a.FPS > b.FPS
	}
	return a.BitrateKbps > b.BitrateKbps
}

func buildPlayback(formats []ytdlp.Format) []PlaybackOption {
	byHeight := make(map[int]PlaybackOption)

	for _, format := range formats {
		if format.Kind != ytdlp.KindCombined || format.Height == 0 {
			continue
		}
		if format.Ext != "mp4" || codecFamily(format.VideoCodec) != "avc1" {
			continue
		}
		byHeight[format.Height] = PlaybackOption{
			ID:            format.ID,
			Label:         fmt.Sprintf("%dp", format.Height),
			Height:        format.Height,
			FPS:           format.FPS,
			Mode:          ModeDirect,
			Container:     "mp4",
			VideoFormatID: format.ID,
		}
	}

	bestVideo := make(map[int]ytdlp.Format)
	for _, format := range formats {
		if format.Kind != ytdlp.KindVideo || format.Height == 0 {
			continue
		}
		if _, ok := containerFor(format); !ok {
			continue
		}
		if current, exists := bestVideo[format.Height]; !exists || betterVideo(format, current) {
			bestVideo[format.Height] = format
		}
	}

	for height, video := range bestVideo {
		if _, hasDirect := byHeight[height]; hasDirect {
			continue
		}
		container, _ := containerFor(video)
		audio, ok := bestAudio(formats, container)
		if !ok {
			continue
		}
		byHeight[height] = PlaybackOption{
			ID:            video.ID + "+" + audio.ID,
			Label:         fmt.Sprintf("%dp", height),
			Height:        height,
			FPS:           video.FPS,
			Mode:          ModeRemux,
			Container:     container,
			VideoFormatID: video.ID,
			AudioFormatID: audio.ID,
		}
	}

	options := make([]PlaybackOption, 0, len(byHeight))
	for _, option := range byHeight {
		options = append(options, option)
	}
	sort.Slice(options, func(i, j int) bool { return options[i].Height > options[j].Height })
	return options
}

func buildDownloads(formats []ytdlp.Format) []DownloadOption {
	bestVideo := make(map[int]ytdlp.Format)
	for _, format := range formats {
		if format.Kind != ytdlp.KindVideo || format.Height == 0 {
			continue
		}
		if current, exists := bestVideo[format.Height]; !exists || betterVideo(format, current) {
			bestVideo[format.Height] = format
		}
	}

	heights := make([]int, 0, len(bestVideo))
	for height := range bestVideo {
		heights = append(heights, height)
	}
	sort.Sort(sort.Reverse(sort.IntSlice(heights)))

	options := make([]DownloadOption, 0)
	for _, height := range heights {
		video := bestVideo[height]
		container := "mp4"
		if video.Ext == "webm" {
			container = "webm"
		}
		audio, ok := bestAudio(formats, container)
		if !ok {
			continue
		}
		size, approx := combineSizes(video, audio)
		options = append(options, DownloadOption{
			ID:             video.ID + "+" + audio.ID,
			Kind:           DownloadVideo,
			Label:          fmt.Sprintf("%dp · %s", height, strings.ToUpper(container)),
			Ext:            container,
			FileSize:       size,
			FileSizeApprox: approx,
			VideoFormatID:  video.ID,
			AudioFormatID:  audio.ID,
		})
	}

	return append(options, audioDownloads(formats)...)
}

func audioDownloads(formats []ytdlp.Format) []DownloadOption {
	audio := make([]ytdlp.Format, 0)
	languages := make(map[string]bool)
	for _, format := range formats {
		if format.Kind != ytdlp.KindAudio || !(audioFits(format, "mp4") || audioFits(format, "webm")) {
			continue
		}
		audio = append(audio, format)
		if format.Language != "" {
			languages[format.Language] = true
		}
	}
	sort.SliceStable(audio, func(i, j int) bool { return betterAudio(audio[i], audio[j]) })

	options := make([]DownloadOption, 0, len(audio))
	for _, format := range audio {
		name, ext := "Opus", "opus"
		if format.Ext == "m4a" {
			name, ext = "M4A", "m4a"
		}
		label := fmt.Sprintf("%s · %d kbps", name, int(math.Round(format.AudioBitrateKbps)))
		if len(languages) > 1 && format.Language != "" {
			label += " · " + format.Language
		}
		options = append(options, DownloadOption{
			ID:             format.ID,
			Kind:           DownloadAudio,
			Label:          label,
			Ext:            ext,
			FileSize:       format.FileSize,
			FileSizeApprox: format.FileSizeApprox,
			AudioFormatID:  format.ID,
		})
	}
	return options
}

func combineSizes(video, audio ytdlp.Format) (int64, bool) {
	if video.FileSize == 0 || audio.FileSize == 0 {
		return 0, false
	}
	return video.FileSize + audio.FileSize, video.FileSizeApprox || audio.FileSizeApprox
}
