package api

import (
	"fmt"
	"net/http"
)

type ErrorCode string

const (
	CodeInvalidQuery          ErrorCode = "INVALID_QUERY"
	CodeInvalidVideoID        ErrorCode = "INVALID_VIDEO_ID"
	CodeInvalidURL            ErrorCode = "INVALID_URL"
	CodeVideoUnavailable      ErrorCode = "VIDEO_UNAVAILABLE"
	CodeVideoPrivate          ErrorCode = "VIDEO_PRIVATE"
	CodeVideoAgeRestricted    ErrorCode = "VIDEO_AGE_RESTRICTED"
	CodeVideoRemoved          ErrorCode = "VIDEO_REMOVED"
	CodeFormatUnsupported     ErrorCode = "FORMAT_UNSUPPORTED"
	CodeSubtitleUnavailable   ErrorCode = "SUBTITLE_UNAVAILABLE"
	CodeExtractionFailed      ErrorCode = "EXTRACTION_FAILED"
	CodeMediaProcessingFailed ErrorCode = "MEDIA_PROCESSING_FAILED"
	CodeUpstreamNetwork       ErrorCode = "UPSTREAM_NETWORK"
	CodeDownloadNotFound      ErrorCode = "DOWNLOAD_NOT_FOUND"
	CodeDownloadCancelled     ErrorCode = "DOWNLOAD_CANCELLED"
	CodeNotFound              ErrorCode = "NOT_FOUND"
	CodeForbidden             ErrorCode = "FORBIDDEN"
	CodeInternal              ErrorCode = "INTERNAL"
	CodeInvalidRequest        ErrorCode = "INVALID_REQUEST"
)

type APIError struct {
	Status  int
	Code    ErrorCode
	Message string
	Err     error
}

func (e *APIError) Error() string {
	if e.Err != nil {
		return fmt.Sprintf("%s: %s: %v", e.Code, e.Message, e.Err)
	}
	return fmt.Sprintf("%s: %s", e.Code, e.Message)
}

func (e *APIError) Unwrap() error {
	return e.Err
}

func NewError(status int, code ErrorCode, message string) *APIError {
	return &APIError{Status: status, Code: code, Message: message}
}

func WrapError(status int, code ErrorCode, message string, err error) *APIError {
	return &APIError{Status: status, Code: code, Message: message, Err: err}
}

func errNotFound() *APIError {
	return NewError(http.StatusNotFound, CodeNotFound, "Unknown API endpoint.")
}
