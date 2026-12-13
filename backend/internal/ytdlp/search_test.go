package ytdlp

import (
	"encoding/json"
	"testing"
)

const sampleSearchJSON = `{
  "_type": "playlist",
  "entries": [
    {
      "ie_key": "Youtube",
      "id": "dQw4w9WgXcQ",
      "title": "Rick Astley - Never Gonna Give You Up",
      "channel": "Rick Astley",
      "channel_url": "https://www.youtube.com/channel/UCuAXFkgsw1L7xaCfnd5JJOw",
      "duration": 212.6,
      "view_count": 1700000000,
      "thumbnails": [
        {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg", "width": 480, "height": 360},
        {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hq720.jpg", "width": 1280, "height": 720}
      ]
    },
    {
      "ie_key": "Youtube",
      "id": "jNQXAC9IVRw",
      "title": "Me at the zoo",
      "uploader": "jawed",
      "duration": null,
      "upload_date": "20050424"
    },
    {
      "ie_key": "YoutubeTab",
      "id": "UCuAXFkgsw1L7xaCfnd5JJOw",
      "title": "A channel, not a video"
    }
  ]
}`

func TestSearchEntryConversion(t *testing.T) {
	var playlist rawSearchPlaylist
	if err := json.Unmarshal([]byte(sampleSearchJSON), &playlist); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}

	var results []SearchResult
	for _, entry := range playlist.Entries {
		if result, ok := entry.toResult(); ok {
			results = append(results, result)
		}
	}

	if len(results) != 2 {
		t.Fatalf("expected 2 videos, got %d", len(results))
	}

	rick := results[0]
	if rick.DurationSeconds == nil || *rick.DurationSeconds != 213 {
		t.Errorf("duration: got %v, want 213", rick.DurationSeconds)
	}
	if rick.Thumbnail != "https://i.ytimg.com/vi/dQw4w9WgXcQ/hq720.jpg" {
		t.Errorf("thumbnail: got %q", rick.Thumbnail)
	}

	zoo := results[1]
	if zoo.Channel != "jawed" {
		t.Errorf("channel fallback: got %q, want jawed", zoo.Channel)
	}
	if zoo.DurationSeconds != nil {
		t.Errorf("duration should be nil, got %d", *zoo.DurationSeconds)
	}
	if zoo.UploadDate != "2005-04-24" {
		t.Errorf("upload date: got %q", zoo.UploadDate)
	}
	if zoo.Thumbnail != "https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg" {
		t.Errorf("thumbnail fallback: got %q", zoo.Thumbnail)
	}
}

func TestClassifyStderr(t *testing.T) {
	tests := []struct {
		name   string
		stderr string
		want   ErrorKind
	}{
		{"private", "ERROR: [youtube] abc: Private video. Sign in if you've been granted access", KindPrivate},
		{"age", "ERROR: [youtube] abc: Sign in to confirm your age", KindAgeRestricted},
		{"bot", "ERROR: [youtube] abc: Sign in to confirm you're not a bot", KindBotCheck},
		{"removed", "ERROR: [youtube] abc: This video has been removed by the uploader", KindRemoved},
		{"unavailable", "ERROR: [youtube] abc: Video unavailable", KindUnavailable},
		{"network", "ERROR: Unable to download API page: <urlopen error [Errno 11001] getaddrinfo failed>", KindNetwork},
		{"unknown", "ERROR: something new and strange", KindUnknown},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := classifyStderr(tt.stderr); got != tt.want {
				t.Errorf("classifyStderr() = %v, want %v", got, tt.want)
			}
		})
	}
}
