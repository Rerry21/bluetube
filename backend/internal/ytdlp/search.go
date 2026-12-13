package ytdlp

import (
	"context"
	"fmt"
	"math"
	"time"
)

type SearchResult struct {
	ID              string
	Title           string
	URL             string
	Thumbnail       string
	Channel         string
	ChannelURL      string
	DurationSeconds *int64
	ViewCount       *int64
	UploadDate      string
}

type rawThumbnail struct {
	URL    string `json:"url"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type rawSearchEntry struct {
	ID         string         `json:"id"`
	IEKey      string         `json:"ie_key"`
	Title      string         `json:"title"`
	URL        string         `json:"url"`
	Channel    string         `json:"channel"`
	Uploader   string         `json:"uploader"`
	ChannelURL string         `json:"channel_url"`
	Duration   *float64       `json:"duration"`
	ViewCount  *int64         `json:"view_count"`
	UploadDate string         `json:"upload_date"`
	Timestamp  *int64         `json:"timestamp"`
	Thumbnails []rawThumbnail `json:"thumbnails"`
}

type rawSearchPlaylist struct {
	Entries []rawSearchEntry `json:"entries"`
}

func (c *Client) Search(ctx context.Context, query string, limit int) ([]SearchResult, error) {
	var playlist rawSearchPlaylist
	err := c.runJSON(ctx, &playlist,
		"--flat-playlist",
		"--dump-single-json",
		"--",
		fmt.Sprintf("ytsearch%d:%s", limit, query),
	)
	if err != nil {
		return nil, err
	}

	results := make([]SearchResult, 0, len(playlist.Entries))
	for _, entry := range playlist.Entries {
		if result, ok := entry.toResult(); ok {
			results = append(results, result)
		}
	}
	return results, nil
}

func (e rawSearchEntry) toResult() (SearchResult, bool) {
	if !ValidVideoID(e.ID) || (e.IEKey != "" && e.IEKey != "Youtube") {
		return SearchResult{}, false
	}

	channel := e.Channel
	if channel == "" {
		channel = e.Uploader
	}

	return SearchResult{
		ID:              e.ID,
		Title:           e.Title,
		URL:             WatchURL(e.ID),
		Thumbnail:       bestThumbnail(e.ID, e.Thumbnails),
		Channel:         channel,
		ChannelURL:      e.ChannelURL,
		DurationSeconds: roundSeconds(e.Duration),
		ViewCount:       e.ViewCount,
		UploadDate:      isoDate(e.UploadDate, e.Timestamp),
	}, true
}

func WatchURL(id string) string {
	return "https://www.youtube.com/watch?v=" + id
}

func bestThumbnail(id string, thumbnails []rawThumbnail) string {
	best := ""
	bestWidth := -1
	for _, thumb := range thumbnails {
		if thumb.URL != "" && thumb.Width > bestWidth && thumb.Width <= 1280 {
			best = thumb.URL
			bestWidth = thumb.Width
		}
	}
	if best == "" {
		return "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"
	}
	return best
}

func roundSeconds(value *float64) *int64 {
	if value == nil || *value < 0 {
		return nil
	}
	rounded := int64(math.Round(*value))
	return &rounded
}

func isoDate(uploadDate string, timestamp *int64) string {
	if parsed, err := time.Parse("20060102", uploadDate); err == nil {
		return parsed.Format("2006-01-02")
	}
	if timestamp != nil {
		return time.Unix(*timestamp, 0).UTC().Format("2006-01-02")
	}
	return ""
}
