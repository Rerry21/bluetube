package ytdlp

import (
	"fmt"
	"strings"
)

type ErrorKind int

const (
	KindUnknown ErrorKind = iota
	KindNotInstalled
	KindTimeout
	KindNetwork
	KindUnavailable
	KindPrivate
	KindAgeRestricted
	KindRemoved
	KindBotCheck
	KindBadOutput
)

type Error struct {
	Kind    ErrorKind
	Message string
	Stderr  string
	Err     error
}

func (e *Error) Error() string {
	if e.Err != nil {
		return fmt.Sprintf("yt-dlp: %s: %v", e.Message, e.Err)
	}
	return "yt-dlp: " + e.Message
}

func (e *Error) Unwrap() error {
	return e.Err
}

type stderrRule struct {
	kind     ErrorKind
	patterns []string
}

var stderrRules = []stderrRule{
	{KindPrivate, []string{"private video"}},
	{KindAgeRestricted, []string{"confirm your age", "age-restricted", "inappropriate for some users"}},
	{KindBotCheck, []string{"not a bot"}},
	{KindRemoved, []string{"has been removed", "account associated with this video has been terminated", "removed by the uploader"}},
	{KindUnavailable, []string{"video unavailable", "is not available", "does not exist"}},
	{KindNetwork, []string{
		"unable to download",
		"getaddrinfo failed",
		"failed to resolve",
		"name or service not known",
		"network is unreachable",
		"connection reset",
		"connection refused",
		"timed out",
		"urlopen error",
	}},
}

func classifyStderr(stderr string) ErrorKind {
	lower := strings.ToLower(stderr)
	for _, rule := range stderrRules {
		for _, pattern := range rule.patterns {
			if strings.Contains(lower, pattern) {
				return rule.kind
			}
		}
	}
	return KindUnknown
}

func firstErrorLine(stderr string) string {
	for _, line := range strings.Split(stderr, "\n") {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "ERROR:") {
			return line
		}
	}
	return "yt-dlp exited with an error"
}

func ClassifyOutput(output string) ErrorKind {
	return classifyStderr(output)
}

func FirstErrorLine(output string) string {
	return firstErrorLine(output)
}
