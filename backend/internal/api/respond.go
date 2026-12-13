package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

type errorInfo struct {
	Code    ErrorCode `json:"code"`
	Message string    `json:"message"`
}

type errorBody struct {
	Error errorInfo `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	encoder := json.NewEncoder(w)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(value); err != nil {
		slog.Warn("failed to write JSON response", "err", err)
	}
}

func writeError(w http.ResponseWriter, r *http.Request, err error) {
	var apiErr *APIError
	if !errors.As(err, &apiErr) {
		apiErr = WrapError(http.StatusInternalServerError, CodeInternal, "Unexpected server error.", err)
	}

	if apiErr.Status >= http.StatusInternalServerError {
		slog.Error("request failed",
			"method", r.Method,
			"path", r.URL.Path,
			"code", apiErr.Code,
			"err", apiErr,
		)
	}

	writeJSON(w, apiErr.Status, errorBody{
		Error: errorInfo{Code: apiErr.Code, Message: apiErr.Message},
	})
}
