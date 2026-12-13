package catalog

import (
	"testing"

	"bluetube/internal/ytdlp"
)

func sampleFormats() []ytdlp.Format {
	return []ytdlp.Format{
		{ID: "249", Kind: ytdlp.KindAudio, Ext: "webm", AudioCodec: "opus", AudioBitrateKbps: 50, FileSize: 1_000},
		{ID: "140", Kind: ytdlp.KindAudio, Ext: "m4a", AudioCodec: "mp4a.40.2", AudioBitrateKbps: 129, FileSize: 3_000},
		{ID: "251", Kind: ytdlp.KindAudio, Ext: "webm", AudioCodec: "opus", AudioBitrateKbps: 135, FileSize: 3_500},
		{ID: "18", Kind: ytdlp.KindCombined, Ext: "mp4", VideoCodec: "avc1.42001E", AudioCodec: "mp4a.40.2", Height: 360, FPS: 25},
		{ID: "134", Kind: ytdlp.KindVideo, Ext: "mp4", VideoCodec: "avc1.4d401e", Height: 360, FPS: 25, FileSize: 8_000},
		{ID: "136", Kind: ytdlp.KindVideo, Ext: "mp4", VideoCodec: "avc1.64001f", Height: 720, FPS: 25, FileSize: 30_000},
		{ID: "247", Kind: ytdlp.KindVideo, Ext: "webm", VideoCodec: "vp9", Height: 720, FPS: 25, FileSize: 24_000},
		{ID: "137", Kind: ytdlp.KindVideo, Ext: "mp4", VideoCodec: "avc1.640028", Height: 1080, FPS: 25, FileSize: 64_000},
		{ID: "399", Kind: ytdlp.KindVideo, Ext: "mp4", VideoCodec: "av01.0.08M.08", Height: 1080, FPS: 25},
		{ID: "313", Kind: ytdlp.KindVideo, Ext: "webm", VideoCodec: "vp9", Height: 2160, FPS: 25, FileSize: 370_000, FileSizeApprox: true},
	}
}

func TestPlayback(t *testing.T) {
	cat := Build(sampleFormats())

	want := []struct {
		id        string
		mode      PlaybackMode
		container string
	}{
		{"313+251", ModeRemux, "webm"},
		{"137+140", ModeRemux, "mp4"},
		{"136+140", ModeRemux, "mp4"},
		{"18", ModeDirect, "mp4"},
	}

	if len(cat.Playback) != len(want) {
		t.Fatalf("expected %d playback options, got %+v", len(want), cat.Playback)
	}
	for i, w := range want {
		got := cat.Playback[i]
		if got.ID != w.id || got.Mode != w.mode || got.Container != w.container {
			t.Errorf("option %d = %+v, want %+v", i, got, w)
		}
	}
}

func TestDownloads(t *testing.T) {
	cat := Build(sampleFormats())

	ids := make([]string, 0, len(cat.Downloads))
	for _, option := range cat.Downloads {
		ids = append(ids, option.ID)
	}
	want := []string{"313+251", "137+140", "136+140", "134+140", "251", "140", "249"}

	if len(ids) != len(want) {
		t.Fatalf("got %v, want %v", ids, want)
	}
	for i := range want {
		if ids[i] != want[i] {
			t.Fatalf("got %v, want %v", ids, want)
		}
	}

	top := cat.Downloads[0]
	if top.FileSize != 373_500 || !top.FileSizeApprox {
		t.Errorf("2160p size = %d approx=%v", top.FileSize, top.FileSizeApprox)
	}

	if _, ok := cat.FindDownload("137+140"); !ok {
		t.Error("FindDownload should find 137+140")
	}
	if _, ok := cat.FindDownload("137+999"); ok {
		t.Error("FindDownload must reject unknown combinations")
	}
}
