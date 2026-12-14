package downloads

import (
	"strconv"
	"strings"
)

const progressPrefix = "BTP"

const progressTemplate = "download:" + progressPrefix +
	" %(progress.status)s" +
	" %(progress.downloaded_bytes)s" +
	" %(progress.total_bytes)s" +
	" %(progress.total_bytes_estimate)s" +
	" %(progress.speed)s"

type progressLine struct {
	status     string
	downloaded int64
	total      int64
	speed      float64
}

func parseProgressLine(line string) (progressLine, bool) {
	fields := strings.Fields(line)
	if len(fields) != 6 || fields[0] != progressPrefix {
		return progressLine{}, false
	}

	total := parseInt(fields[3])
	if total == 0 {
		total = parseInt(fields[4])
	}

	return progressLine{
		status:     fields[1],
		downloaded: parseInt(fields[2]),
		total:      total,
		speed:      parseFloat(fields[5]),
	}, true
}

func parseInt(value string) int64 {
	number, err := strconv.ParseFloat(value, 64)
	if err != nil || number < 0 {
		return 0
	}
	return int64(number)
}

func parseFloat(value string) float64 {
	number, err := strconv.ParseFloat(value, 64)
	if err != nil || number < 0 {
		return 0
	}
	return number
}

type part struct {
	downloaded int64
	total      int64
	finished   bool
}

type tracker struct {
	expectedTotal int64
	parts         []part
	speed         float64
}

func (t *tracker) apply(line progressLine) {
	if len(t.parts) == 0 || t.parts[len(t.parts)-1].finished {
		t.parts = append(t.parts, part{})
	}
	current := &t.parts[len(t.parts)-1]
	current.downloaded = line.downloaded
	if line.total > 0 {
		current.total = line.total
	}
	if line.status == "finished" {
		current.finished = true
		if current.total == 0 {
			current.total = current.downloaded
		}
	}
	t.speed = line.speed
}

func (t *tracker) finishedParts() int {
	count := 0
	for _, p := range t.parts {
		if p.finished {
			count++
		}
	}
	return count
}

func (t *tracker) progress() Progress {
	var downloaded, knownTotal int64
	for _, p := range t.parts {
		downloaded += p.downloaded
		knownTotal += p.total
	}

	total := knownTotal
	if t.expectedTotal > total {
		total = t.expectedTotal
	}

	result := Progress{Downloaded: downloaded, Total: total, Speed: t.speed}
	if total > 0 {
		result.Percent = min(float64(downloaded)/float64(total)*100, 99.9)
		if t.speed > 0 && total > downloaded {
			result.ETASeconds = int64(float64(total-downloaded) / t.speed)
		}
	}
	return result
}
