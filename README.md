# BlueTube

![Go](https://img.shields.io/badge/Go-1.24-00ADD8?logo=go&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

A YouTube client with a Go backend and a React frontend. Search, stream and download videos with no ads, no account and no tracking.

A lightweight Go server wraps [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/) behind a typed REST API, and a React app provides the player and download manager.

## Features

- **Search** by keyword, video URL or video ID
- **Custom player** with seeking, volume, fullscreen, playback speed and keyboard shortcuts
- **Quality selection** generated from each video's available formats
- **Subtitles**, including auto-generated captions
- **Direct and remuxed streaming**: proxies combined formats with HTTP range support, and remuxes separate video and audio with FFmpeg on the fly
- **Downloads** as video (MP4/WebM) or audio (M4A/Opus), with live progress, cancellation and automatic cleanup
- **Typed error handling** for private, age-restricted, removed and region-locked videos, network failures and missing dependencies

## Architecture

```mermaid
flowchart LR
    B[React + TypeScript] -->|/api| V[Vite :5173]
    V -->|proxy| G[Go API :8080]
    G --> Y[yt-dlp]
    G --> F[FFmpeg]
    Y --> YT[(YouTube)]
    F --> YT
```

- The frontend communicates only with the Go API.
- The backend resolves search results, metadata and stream URLs through yt-dlp, then either proxies the stream directly or remuxes it with FFmpeg.
- Downloads run as background jobs with a concurrency limit and are written to `backend/data/downloads/`.
- Video metadata is cached in memory, and expired stream URLs are refreshed automatically.

## Requirements

| Dependency | Version |
| --- | --- |
| [Go](https://go.dev/dl/) | 1.24+ |
| [Node.js](https://nodejs.org/) | 20.19+ |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | latest |
| [FFmpeg](https://ffmpeg.org/) | 6+ |
| [Deno](https://deno.com/) | 2+ |

**Windows**

```powershell
winget install GoLang.Go OpenJS.NodeJS.LTS yt-dlp.yt-dlp Gyan.FFmpeg DenoLand.Deno
```

**macOS**

```bash
brew install go node yt-dlp ffmpeg deno
```

**Linux**

Install Go, Node.js, FFmpeg and Deno with your package manager, and yt-dlp from its [releases page](https://github.com/yt-dlp/yt-dlp/releases).

yt-dlp should be kept current, since YouTube changes frequently:

```bash
yt-dlp -U
```

## Getting started

```bash
git clone https://github.com/Rerry21/bluetube.git
cd bluetube
```

**Backend**

```bash
cd backend
go run ./cmd/bluetube
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

To verify that all dependencies are detected:

```bash
curl http://127.0.0.1:8080/api/health
```

## Configuration

### Backend

| Variable | Default | Description |
| --- | --- | --- |
| `BLUETUBE_ADDR` | `127.0.0.1:8080` | Listen address (loopback only) |
| `BLUETUBE_YTDLP` | `yt-dlp` | Path to yt-dlp |
| `BLUETUBE_FFMPEG` | `ffmpeg` | Path to FFmpeg |
| `BLUETUBE_DENO` | `deno` | Path to Deno |
| `BLUETUBE_DATA_DIR` | `data` | Downloads and temp directory |

If the port changes, update the proxy target in `frontend/vite.config.ts`.

### Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_USE_MOCKS` | `false` | Run the UI against mock data |
| `VITE_LIVE` | | Comma-separated features to keep live while mocks are on: `search`, `video`, `stream`, `downloads` |

## Project structure

```
bluetube/
├── backend/
│   ├── cmd/bluetube/        entry point
│   └── internal/
│       ├── api/             handlers, middleware, JSON types
│       ├── cache/           generic TTL cache
│       ├── catalog/         playback and download option builder
│       ├── config/          environment configuration
│       ├── downloads/       job manager, progress tracking, file handling
│       ├── media/           FFmpeg remuxing
│       ├── proc/            cross-platform process tree termination
│       └── ytdlp/           yt-dlp client and error classification
└── frontend/
    └── src/
        ├── api/             typed API client and error mapping
        ├── components/      layout, player, video and download UI
        ├── context/         download state
        ├── hooks/           data fetching and player logic
        ├── mocks/           mock data layer
        ├── pages/           routes
        └── types/           API contracts
```

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Dependency status and versions |
| `GET` | `/api/search?q=` | Search videos |
| `GET` | `/api/videos/{id}` | Metadata, playback and download options |
| `GET` | `/api/videos/{id}/stream?option=&start=` | Stream a playback option |
| `GET` | `/api/videos/{id}/subtitles/{track}` | Subtitle track (WebVTT) |
| `POST` | `/api/downloads` | Start a download |
| `GET` | `/api/downloads/{id}` | Download status |
| `DELETE` | `/api/downloads/{id}` | Cancel or remove a download |
| `GET` | `/api/downloads/{id}/file` | Retrieve a completed file |

## Security

- Binds to loopback only and rejects non-loopback addresses.
- Validates `Origin` and `Host` headers to block cross-site requests and DNS rebinding.
- Validates all video IDs, queries and option IDs; only server-generated options are accepted.
- Runs yt-dlp and FFmpeg without a shell, with arguments separated by `--`.
- Restricts all file output to a single managed directory with sanitized filenames and path traversal checks.
- Terminates the full process tree and removes temp files on cancellation.

## Development

```bash
cd backend
go vet ./...
go test ./...
```

```bash
cd frontend
npx tsc -b
npm run lint
```

## Contributing

Issues and pull requests are welcome. For larger changes, please open an issue first.

## Disclaimer

BlueTube is not affiliated with, endorsed by, or connected to YouTube or Google. It is intended for personal use. Users are responsible for complying with [YouTube's Terms of Service](https://www.youtube.com/t/terms) and applicable copyright law. BlueTube is not designed to be hosted as a public service.

## License

[MIT](LICENSE)