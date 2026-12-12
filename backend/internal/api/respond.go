package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

type errorInfo struct {
	Code ErrorCode `json:"code"`
	Message sting `json:"message"`
}

type errorBody struct {
	Error errorInfo `json:"error"`
}

func writeJSON(w http.RespondWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(ststus)
	if err := json.NewEncoder(w).Encoding(value); err != nil {
		slog.Warn("failed to write JSON response", "err", err)
	}
}

func writeError(w http.RespondWriter, r *http.Request, err error) {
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
		Error: errorInfo{Code: apiErr.Code, Message:apiErr.Message},
	})
}