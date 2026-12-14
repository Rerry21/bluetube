package downloads

import (
	"path/filepath"
	"testing"
)

func TestParseProgressLine(t *testing.T) {
	line, ok := parseProgressLine("BTP downloading 1048576 4194304 NA 524288.5")
	if !ok {
		t.Fatal("expected progress line to parse")
	}
	if line.status != "downloading" || line.downloaded != 1048576 || line.total != 4194304 || line.speed != 524288.5 {
		t.Errorf("unexpected parse: %+v", line)
	}

	estimate, ok := parseProgressLine("BTP downloading 100 NA 2000.7 NA")
	if !ok || estimate.total != 2000 || estimate.speed != 0 {
		t.Errorf("estimate fallback failed: %+v", estimate)
	}

	if _, ok := parseProgressLine("[download] Destination: media.f137.mp4"); ok {
		t.Error("normal output must not parse as progress")
	}
}

func TestTrackerAcrossParts(t *testing.T) {
	tr := &tracker{expectedTotal: 1000}
	tr.apply(progressLine{status: "downloading", downloaded: 400, total: 800, speed: 100})
	if p := tr.progress(); p.Percent != 40 || p.ETASeconds != 6 {
		t.Errorf("part 1 progress = %+v", p)
	}

	tr.apply(progressLine{status: "finished", downloaded: 800, total: 800})
	tr.apply(progressLine{status: "downloading", downloaded: 100, total: 200, speed: 50})
	if p := tr.progress(); p.Downloaded != 900 || p.Percent != 90 {
		t.Errorf("part 2 progress = %+v", p)
	}
	if tr.finishedParts() != 1 {
		t.Errorf("finished parts = %d", tr.finishedParts())
	}
}

func TestSafeFileNames(t *testing.T) {
	tests := []struct {
		title string
		label string
		ext   string
		want  string
	}{
		{"Rick Astley - Never Gonna Give You Up", "1080p · MP4", "mp4", "Rick Astley - Never Gonna Give You Up [1080p].mp4"},
		{`..\..\Windows\System32\evil`, "720p · MP4", "mp4", ".. .. Windows System32 evil [720p].mp4"},
		{`What? Yes: "No" <maybe>|*`, "M4A · 129 kbps", "m4a", "What Yes No maybe [M4A].m4a"},
		{"CON", "360p · MP4", "mp4", "_CON [360p].mp4"},
		{"   ...   ", "Opus · 50 kbps", "opus", "video [Opus].opus"},
		{"강남스타일 M/V", "720p · WEBM", "webm", "강남스타일 M V [720p].webm"},
	}

	for _, tt := range tests {
		got := finalFileName(tt.title, tt.label, tt.ext)
		if got != tt.want {
			t.Errorf("finalFileName(%q) = %q, want %q", tt.title, got, tt.want)
		}
		if filepath.Base(got) != got {
			t.Errorf("%q contains a path separator", got)
		}
	}
}

func TestIsInside(t *testing.T) {
	dir := filepath.Join("data", "downloads")
	if !isInside(dir, filepath.Join(dir, "video.mp4")) {
		t.Error("file inside the folder should be allowed")
	}
	if isInside(dir, filepath.Join(dir, "..", "secret.txt")) {
		t.Error("path escaping the folder must be rejected")
	}
}
