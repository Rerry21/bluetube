package api

import (
	"net/http"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

const (
	maxQueryLength     = 200
	defaultSearchLimit = 20
	maxSearchLimit     = 50
)

func validateQuery(raw string) (string, error) {
	query := strings.TrimSpace(raw)
	if query == "" || utf8.RuneCountInString(query) > maxQueryLength {
		return "", NewError(http.StatusBadRequest, CodeInvalidQuery, "Search must be between 1 and 200 characters.")
	}
	if strings.ContainsFunc(query, unicode.IsControl) {
		return "", NewError(http.StatusBadRequest, CodeInvalidQuery, "Search contains invalid characters.")
	}
	return query, nil
}

func parseLimit(raw string) (int, error) {
	if raw == "" {
		return defaultSearchLimit, nil
	}
	limit, err := strconv.Atoi(raw)
	if err != nil || limit < 1 || limit > maxSearchLimit {
		return 0, NewError(http.StatusBadRequest, CodeInvalidQuery, "Limit must be a number from 1 to 50.")
	}
	return limit, nil
}
