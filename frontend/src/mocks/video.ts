import type {
  AudioTrack,
  DownloadOption,
  MediaFormat,
  PlaybackOption,
  SubtitleTrack,
  VideoDetailss,
  VideoSummary,
} from "../types/api";
import { ApiError } from "../api/errors";
import { MOCK_VIDEOS } from "./data";
import { delay } from "./delay";

type VideoFormat = Extract<MediaFormat, { kind: "video" }>;
type AudioFormat = Extract<MediaFormat, { kind: "audio" }>;

interface Rung {
  height: number;
  width: number;
  kbps: number;
  avcId?: string;
  vp9Id: string;
}

interface MockProfile {
  maxHeight: number;
  subtitles: SubtitleTrack[];
}

const LADDER: readonly Rung[] = [
  { height: 144, width: 256, kbps: 80, avcId: "160", vp9Id: "278" },
  { height: 240, width: 426, kbps: 150, avcId: "133", vp9Id: "242" },
  { height: 360, width: 640, kbps: 300, avcId: "134", vp9Id: "243" },
  { height: 480, width: 854, kbps: 600, avcId: "135", vp9Id: "244" },
  { height: 720, width: 1280, kbps: 1200, avcId: "136", vp9Id: "247" },
  { height: 1080, width: 1920, kbps: 2500, avcId: "137", vp9Id: "248" },
  { height: 1440, width: 2560, kbps: 6000, vp9Id: "271" },
  { height: 2160, width: 3840, kbps: 14000, vp9Id: "313" },
];

const AAC: AudioTrack = { codec: "mp4a.40.2", bitrateKbps: 129, sampleRate: 44100 };
const OPUS: AudioTrack = { codec: "opus", bitrateKbps: 130, sampleRate: 48000 };
const OPUS_LOW: AudioTrack = { codec: "opus", bitrateKbps: 50, sampleRate: 48000 };

const subtitle = (language: string, label: string, automatic = false): SubtitleTrack => ({
  id: automatic ? `${language}-auto` : language,
  language,
  label: automatic ? `${label} (auto-generated)` : label,
  automatic,
});

const PROFILES: Partial<Record<string, MockProfile>> = {
  dQw4w9WgXcQ: {
    maxHeight: 2160,
    subtitles: [
      subtitle("en", "English"),
      subtitle("es", "Spanish"),
      subtitle("fr", "French"),
      subtitle("en", "English", true),
    ],
  },
  jNQXAC9IVRw: { maxHeight: 240, subtitles: [] },
  "9bZkp7q19f0": {
    maxHeight: 1080,
    subtitles: [subtitle("ko", "Korean"), subtitle("en", "English", true)],
  },
  kJQP7kiw5Fk: { maxHeight: 1080, subtitles: [subtitle("es", "Spanish")] },
  YQHsXMglC9A: {
    maxHeight: 1080,
    subtitles: [subtitle("en", "English"), subtitle("en", "English", true)],
  },
};

const DEFAULT_PROFILE: MockProfile = {
  maxHeight: 720,
  subtitles: [subtitle("en", "English", true)],
};

const sizeOf = (kbps: number, seconds: number) => Math.round((kbps * 1000 * seconds) / 8);

const addSizes = (a?: number, b?: number) => (a !== undefined && b !== undefined ? a + b : undefined);

const isVideoOnly = (format: MediaFormat): format is VideoFormat => format.kind === "video";
const isAudioOnly = (format: MediaFormat): format is AudioFormat => format.kind === "audio";

function magicError(videoId: string): ApiError | undefined {
  if (videoId.startsWith("private")) {
    return new ApiError("VIDEO_PRIVATE", "simulated private video", 403);
  }
  if (videoId.startsWith("removed")) {
    return new ApiError("VIDEO_REMOVED", "simulated removed video", 404);
  }
  if (videoId.startsWith("ageLimit")) {
    return new ApiError("VIDEO_AGE_RESTRICTED", "simulated age restriction", 403);
  }
  if (videoId.startsWith("broken")) {
    return new ApiError("EXTRACTION_FAILED", "simulated yt-dlp failure", 502);
  }
  return undefined;
}

function fallbackSummary(videoId: string): VideoSummary {
  return {
    id: videoId,
    title: `Mock video ${videoId}`,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    thumbnail: "",
    channel: "BlueTube Mock Channel",
    durationSeconds: 600,
  };
}

function buildFormats(maxHeight: number, seconds: number): MediaFormat[] {
  const formats: MediaFormat[] = [
    {
      id: "249",
      kind: "audio",
      ext: "webm",
      audio: OPUS_LOW,
      bitrateKbps: 50,
      fileSizeBytes: sizeOf(50, seconds),
      fileSizeApproximate: false,
    },
    {
      id: "140",
      kind: "audio",
      ext: "m4a",
      audio: AAC,
      bitrateKbps: 129,
      fileSizeBytes: sizeOf(129, seconds),
      fileSizeApproximate: false,
    },
    {
      id: "251",
      kind: "audio",
      ext: "webm",
      audio: OPUS,
      bitrateKbps: 130,
      fileSizeBytes: sizeOf(130, seconds),
      fileSizeApproximate: false,
    },
  ];

  const combined = LADDER.filter((rung) => rung.height <= Math.min(360, maxHeight)).at(-1);
  if (combined) {
    formats.push({
      id: "18",
      kind: "combined",
      ext: "mp4",
      video: { width: combined.width, height: combined.height, fps: 30, codec: "avc1.42001E" },
      audio: { codec: "mp4a.40.2", bitrateKbps: 96, sampleRate: 44100 },
      bitrateKbps: combined.kbps + 96,
      fileSizeBytes: sizeOf(combined.kbps + 96, seconds),
      fileSizeApproximate: true,
    });
  }

  for (const rung of LADDER) {
    if (rung.height > maxHeight) {
      break;
    }
    if (rung.avcId) {
      formats.push({
        id: rung.avcId,
        kind: "video",
        ext: "mp4",
        video: { width: rung.width, height: rung.height, fps: 30, codec: "avc1.4d401f" },
        bitrateKbps: rung.kbps,
        fileSizeBytes: sizeOf(rung.kbps, seconds),
        fileSizeApproximate: true,
      });
    }
    const vp9Kbps = Math.round(rung.kbps * 0.8);
    formats.push({
      id: rung.vp9Id,
      kind: "video",
      ext: "webm",
      video: { width: rung.width, height: rung.height, fps: 30, codec: "vp09.00.40.08" },
      bitrateKbps: vp9Kbps,
      fileSizeBytes: sizeOf(vp9Kbps, seconds),
      fileSizeApproximate: true,
    });
  }

  return formats;
}

function buildPlayback(formats: MediaFormat[]): PlaybackOption[] {
  const byHeight = new Map<number, PlaybackOption>();

  for (const format of formats) {
    if (format.kind === "combined") {
      byHeight.set(format.video.height, {
        id: format.id,
        label: `${format.video.height}p`,
        height: format.video.height,
        fps: format.video.fps,
        mode: "direct",
        container: "mp4",
      });
    }
  }

  for (const format of formats.filter(isVideoOnly)) {
    const { height, fps } = format.video;
    const existing = byHeight.get(height);
    if (existing && (existing.mode === "direct" || existing.container === "mp4")) {
      continue;
    }
    const mp4 = format.ext === "mp4";
    byHeight.set(height, {
      id: `${format.id}+${mp4 ? "140" : "251"}`,
      label: `${height}p`,
      height,
      fps,
      mode: "remux",
      container: mp4 ? "mp4" : "webm",
    });
  }

  return [...byHeight.values()].sort((a, b) => b.height - a.height);
}

function buildDownloads(formats: MediaFormat[]): DownloadOption[] {
  const audio = formats.filter(isAudioOnly);
  const aac = audio.find((format) => format.id === "140");
  const opus = audio.find((format) => format.id === "251");

  const bestByHeight = new Map<number, VideoFormat>();
  for (const format of formats.filter(isVideoOnly)) {
    const current = bestByHeight.get(format.video.height);
    if (!current || (current.ext !== "mp4" && format.ext === "mp4")) {
      bestByHeight.set(format.video.height, format);
    }
  }

  const videoOptions: DownloadOption[] = [];
  for (const [height, video] of [...bestByHeight.entries()].sort(([a], [b]) => b - a)) {
    const pair = video.ext === "mp4" ? aac : opus;
    if (!pair) {
      continue;
    }
    videoOptions.push({
      id: `${video.id}+${pair.id}`,
      kind: "video",
      label: `${height}p · ${video.ext.toUpperCase()}`,
      ext: video.ext,
      fileSizeBytes: addSizes(video.fileSizeBytes, pair.fileSizeBytes),
      fileSizeApproximate: video.fileSizeApproximate || pair.fileSizeApproximate,
    });
  }

  const audioOptions: DownloadOption[] = [...audio]
    .sort((a, b) => (b.bitrateKbps ?? 0) - (a.bitrateKbps ?? 0))
    .map((format) => ({
      id: format.id,
      kind: "audio",
      label: `${format.ext === "m4a" ? "M4A" : "Opus"} · ${format.audio.bitrateKbps ?? "?"} kbps`,
      ext: format.ext,
      fileSizeBytes: format.fileSizeBytes,
      fileSizeApproximate: format.fileSizeApproximate,
    }));

  return [...videoOptions, ...audioOptions];
}

function describe(title: string): string {
  return [
    `This is mock data for "${title}".`,
    "",
    "The real description will come from yt-dlp once the Go backend is ready.",
    "Formats, quality options and subtitles below are generated from a realistic format list,",
    "so the page behaves the same way it will with real data.",
  ].join("\n");
}

export async function mockGetVideo(videoId: string, signal?: AbortSignal): Promise<VideoDetailss> {
  await delay(700, signal);

  const error = magicError(videoId);
  if (error) {
    throw error;
  }

  const summary = MOCK_VIDEOS.find((video) => video.id === videoId) ?? fallbackSummary(videoId);
  const profile = PROFILES[videoId] ?? DEFAULT_PROFILE;
  const formats = buildFormats(profile.maxHeight, summary.durationSeconds ?? 600);

  return {
    ...summary,
    description: describe(summary.title),
    isLive: false,
    formats,
    playback: buildPlayback(formats),
    downloads: buildDownloads(formats),
    subtitles: profile.subtitles,
  };
}