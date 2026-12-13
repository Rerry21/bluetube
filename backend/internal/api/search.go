package api

import (
	"net/http"

	"bluetube/internal/ytdlp"
)

func (s *Server) handleSearch(w http.ResponseWriter, r *http.Request) error {
	params := r.URL.Query()

	query, err := validateQuery(params.Get("q"))
	if err != nil {
		return err
	}
	limit, err := parseLimit(params.Get("limit"))
	if err != nil {
		return err
	}

	results, err := s.ytdlp.Search(r.Context(), query, limit)
	if err != nil {
		return mapYtdlpError(err)
	}

	summaries := make([]VideoSummary, 0, len(results))
	for _, result := range results {
		summaries = append(summaries, toVideoSummary(result))
	}

	writeJSON(w, http.StatusOK, SearchResponse{Query: query, Results: summaries})
	return nil
}

func toVideoSummary(result ytdlp.SearchResult) VideoSummary {
	return VideoSummary{
		ID:              result.ID,
		Title:           result.Title,
		URL:             result.URL,
		Thumbnail:       result.Thumbnail,
		Channel:         result.Channel,
		ChannelURL:      result.ChannelURL,
		DurationSeconds: result.DurationSeconds,
		ViewCount:       result.ViewCount,
		UploadDate:      result.UploadDate,
	}
}
