# BlueTube

A private, local YouTube client. Search, watch and download YouTube videos from your own machine: no ads, no account, no tracking.

BlueTube runs entirely on your computer. A small Go server talks to [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/), and a React app gives you a clean player and download manager in your browser.

> Built as a learning project for Go and TypeScript.

## Features

- **Search** YouTube by keyword, or paste a video link or ID
- **Watch** with a custom player: play/pause, seek, volume, fullscreen, playback speed and keyboard shortcuts
- **Quality switching** built from the formats each video actually has (never hardcoded)
- **Subtitles**, including auto-generated captions
- **Smart streaming**: plays directly when possible, and uses FFmpeg to combine video and audio only when needed
- **Downloads** as video + audio (MP4/WebM) or audio only (M4A/Opus), with live progress, cancel, and automatic cleanup
- **Clear error messages** for private, age-restricted, removed or region-locked videos, network problems and missing tools

## How it works

```mermaid
flowchart LR
    B[Browser<br/>React + TypeScript] -->|/api| V[Vite dev server<br/>:5173]
    V -->|proxy| G[Go API<br/>127.0.0.1:8080]
    G --> Y[yt-dlp]
    G --> F[FFmpeg]
    Y --> YT[(YouTube)]
    F --> YT
```

- The **frontend** never talks to YouTube directly. Everything goes through the Go API.
- The **backend** asks yt-dlp for search results, video details and stream links, then either proxies the stream straight to the player or remuxes separate video and audio with FFmpeg.
- **Downloads** run as background jobs (two at a time) and are saved to `backend/data/downloads/`.

## Requirements

| Tool | Version | Used for |
| --- | --- | --- |
| [Go](https://go.dev/dl/) | 1.24+ | Backend |
| [Node.js](https://nodejs.org/) | 20.19+ | Frontend |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp) | latest | Reading YouTube |
| [FFmpeg](https://ffmpeg.org/) | 6+ | Combining video and audio |
| [Deno](https://deno.com/) | 2+ | Needed by yt-dlp for YouTube |

**Windows**

```powershell
winget install GoLang.Go OpenJS.NodeJS.LTS yt-dlp.yt-dlp Gyan.FFmpeg DenoLand.Deno
```

**macOS**

```bash
brew install go node yt-dlp ffmpeg deno
```

**Linux**: install Go, Node, FFmpeg and Deno from your package manager, and yt-dlp from its [releases page](https://github.com/yt-dlp/yt-dlp/releases) (distro packages are often outdated).

Keep yt-dlp up to date. YouTube changes often, and an old yt-dlp is the most common reason things stop working:

```bash
yt-dlp -U
```

## Getting started

Clone the repo:

```bash
git clone https://github.com/Rerry21/bluetube.git
cd bluetube
```

Start the backend (terminal 1):

```bash
cd backend
go run ./cmd/bluetube
```

Start the frontend (terminal 2):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

Check that all tools were found:

```bash
curl http://127.0.0.1:8080/api/health
```

## Configuration

### Backend

All settings are optional environment variables.

| Variable | Default | Description |
| --- | --- | --- |
| `BLUETUBE_ADDR` | `127.0.0.1:8080` | Address to listen on. Must be a loopback address. |
| `BLUETUBE_YTDLP` | `yt-dlp` | Path to yt-dlp |
| `BLUETUBE_FFMPEG` | `ffmpeg` | Path to FFmpeg |
| `BLUETUBE_DENO` | `deno` | Path to Deno |
| `BLUETUBE_DATA_DIR` | `data` | Folder for downloads and temp files |

If you change the port, update the proxy target in `frontend/vite.config.ts` too.

### Frontend

Set in `frontend/.env.development` or `frontend/.env.development.local`.

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_USE_MOCKS` | `false` | `true` runs the UI on fake data, with no backend needed |
| `VITE_LIVE` | (empty) | With mocks on, a comma-separated list of features to use the real API for: `search`, `video`, `stream`, `downloads` |

## Project structure

```
bluetube/
├── backend/
│   ├── cmd/bluetube/        entry point
│   └── internal/
│       ├── api/             HTTP handlers, middleware, JSON types
│       ├── cache/           generic in-memory TTL cache
│       ├── catalog/         turns raw formats into quality and download options
│       ├── config/          environment configuration
│       ├── downloads/       download jobs, progress, file handling
│       ├── media/           FFmpeg remuxing
│       ├── proc/            cross-platform process-tree cleanup
│       └── ytdlp/           yt-dlp client and error classification
└── frontend/
    └── src/
        ├── api/             typed API client and error handling
        ├── components/      layout, player, video and download UI
        ├── context/         download manager state
        ├── hooks/           data fetching and player logic
        ├── mocks/           fake data for offline development
        ├── pages/           routes
        └── types/           API types shared across the app
```

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Tool availability and versions |
| `GET` | `/api/search?q=` | Search videos |
| `GET` | `/api/videos/{id}` | Video details, quality and download options |
| `GET` | `/api/videos/{id}/stream?option=&start=` | Stream a quality option |
| `GET` | `/api/videos/{id}/subtitles/{track}` | Subtitle track (WebVTT) |
| `POST` | `/api/downloads` | Start a download |
| `GET` | `/api/downloads/{id}` | Download status and progress |
| `DELETE` | `/api/downloads/{id}` | Cancel or remove a download |
| `GET` | `/api/downloads/{id}/file` | Save the finished file |

## Security

BlueTube is designed to run only on your own machine.

- The server listens on **loopback only** and refuses to bind to `0.0.0.0`.
- Requests from other websites are blocked by checking `Origin` and `Host`, which also protects against DNS rebinding.
- Every video ID, search query and option is validated. Only options the server generated itself are accepted.
- yt-dlp and FFmpeg run **without a shell**, with user input passed as separate arguments after `--`.
- Downloads can only be written to one controlled folder. File names are sanitized and path traversal is blocked.
- Cancelled jobs kill the whole process tree and delete their temp files.

## Development

```bash
cd backend && go vet ./... && go test ./...
cd frontend && npx tsc -b && npm run lint
```

## Contributing

Ideas, issues and pull requests are welcome. For bigger changes, please open an issue first to discuss what you'd like to change.

## Disclaimer

BlueTube is an independent, educational project and is **not affiliated with, endorsed by, or connected to YouTube or Google**. It is meant for personal use on your own computer. You are responsible for how you use it and for following [YouTube's Terms of Service](https://www.youtube.com/t/terms) and the copyright laws in your country. Only download content you have the right to download. Do not host BlueTube as a public service.

## License

[MIT](LICENSE)