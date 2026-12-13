package api

import (
	"strings"
	"testing"
)

func TestValidateQuery(t *testing.T) {
	tests := []struct {
		name    string
		input   string
		want    string
		wantErr bool
	}{
		{"trims spaces", "  lofi beats  ", "lofi beats", false},
		{"empty", "", "", true},
		{"only spaces", "   ", "", true},
		{"leading dash is fine", "-v --exec calc", "-v --exec calc", false},
		{"unicode", "강남스타일", "강남스타일", false},
		{"too long", strings.Repeat("a", 201), "", true},
		{"control character", "lofi\x00beats", "", true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := validateQuery(tt.input)
			if (err != nil) != tt.wantErr {
				t.Fatalf("error = %v, wantErr %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("got %q, want %q", got, tt.want)
			}
		})
	}
}

func TestParseLimit(t *testing.T) {
	tests := []struct {
		input   string
		want    int
		wantErr bool
	}{
		{"", defaultSearchLimit, false},
		{"10", 10, false},
		{"0", 0, true},
		{"51", 0, true},
		{"abc", 0, true},
	}

	for _, tt := range tests {
		got, err := parseLimit(tt.input)
		if (err != nil) != tt.wantErr || got != tt.want {
			t.Errorf("parseLimit(%q) = %d, %v", tt.input, got, err)
		}
	}
}
