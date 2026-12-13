package api

import (
	"context"
	"errors"
	"net/http"

	"bluetube/internal/ytdlp"
)

func mapYtdlpError(err error) error {
	if errors.Is(err, context.Canceled) {
		return err
	}

	var ytErr *ytdlp.Error
	if !errors.As(err, &ytErr) {
		return err
	}

	switch ytErr.Kind {
	case ytdlp.KindPrivate:
		return WrapError(http.StatusForbidden, CodeVideoPrivate, "This video is private.", err)
	case ytdlp.KindAgeRestricted:
		return WrapError(http.StatusForbidden, CodeVideoAgeRestricted, "This video is age-restricted.", err)
	case ytdlp.KindRemoved:
		return WrapError(http.StatusNotFound, CodeVideoRemoved, "This video has been removed.", err)
	case ytdlp.KindUnavailable:
		return WrapError(http.StatusNotFound, CodeVideoUnavailable, "This video is unavailable.", err)
	case ytdlp.KindNetwork, ytdlp.KindTimeout:
		return WrapError(http.StatusBadGateway, CodeUpstreamNetwork, "Couldn't reach YouTube.", err)
	case ytdlp.KindNotInstalled:
		return WrapError(http.StatusInternalServerError, CodeInternal, "yt-dlp is not available on the server.", err)
	default:
		return WrapError(http.StatusBadGateway, CodeExtractionFailed, "yt-dlp couldn't get data from YouTube.", err)
	}
}
