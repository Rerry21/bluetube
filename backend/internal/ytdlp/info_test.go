package ytdlp

import (
	"encoding/json"
	"testing"
)

func parseSampleInfo(t *testing.T) *VideoInfo {
	t.Helper()
	var raw rawInfo
	if err := json.Unmarshal([]byte(sampleInfoJSON), &raw); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	return raw.toVideoInfo()
}

func TestInfoFormats(t *testing.T) {
	info := parseSampleInfo(t)

	if len(info.Formats) != 10 {
		t.Fatalf("expected 10 usable formats (storyboard and HLS removed), got %d", len(info.Formats))
	}

	kinds := map[FormatKind]int{}
	for _, format := range info.Formats {
		kinds[format.Kind]++
	}
	if kinds[KindAudio] != 3 || kinds[KindCombined] != 1 || kinds[KindVideo] != 6 {
		t.Errorf("unexpected kind counts: %v", kinds)
	}

	if info.UploadDate != "2009-10-25" || info.IsLive {
		t.Errorf("upload date %q, live %v", info.UploadDate, info.IsLive)
	}
}

func TestInfoSubtitles(t *testing.T) {
	info := parseSampleInfo(t)

	want := []struct {
		id        string
		label     string
		automatic bool
	}{
		{"en", "English", false},
		{"es", "Spanish", false},
		{"en-auto", "English (auto-generated)", true},
	}

	if len(info.Subtitles) != len(want) {
		t.Fatalf("expected %d tracks, got %d: %+v", len(want), len(info.Subtitles), info.Subtitles)
	}
	for i, w := range want {
		got := info.Subtitles[i]
		if got.ID != w.id || got.Label != w.label || got.Automatic != w.automatic {
			t.Errorf("track %d = %+v, want %+v", i, got, w)
		}
	}
	if info.Subtitles[1].URL != "https://sub.example/es.vtt" {
		t.Errorf("expected the vtt variant, got %q", info.Subtitles[1].URL)
	}
}
