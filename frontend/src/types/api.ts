export interface VideoSummary {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  channel: string;
  channelUrl: string;
  durationSeconds?: number;
  viewCount?: number;
  uploadDate?: string;
}

export interface SearchResponse {
  query: string;
  results: VideoSummary[];
}

export interface VideoTrack {
  width: number;
  height: number;
  fps?: number;
  codec: string;
}

export interface AudioTrack {
  codec: string;
  bitrateKbps?: number;
  sampleRate?: number;
}

interface FormatBase {
  id: string;
  ext: string;
  bitrateKbps?: number;
  fileSizeBytes?: number;
  fileSizeApproximate: boolean;
}

export type MediaFormat = 
  | (FormatBase & { kind: "combined"; video: VideoTrack; audio: AudioTrack })
  | (FormatBase & { kind: "video"; video: VideoTrack })
  | (FormatBase & { kind: "audio"; audio: AudioTrack });

export type FormatKind = MediaFormat["kind"];

export interface PlaybackOption {
  id: string;
  label: string;
  height: number;
  fps?: number;
  mode: "direct" | "remux";
  container: "mp4" | "webm";
}

export interface DownloadOption {
  id: string;
  kind: "video" | "audio";
  label: string;
  ext: string;
  fileSizeBytes?: number;
  fileSizeApproximate: boolean;
}

export interface SubtitleTrack {
  id: string;
  language: string;
  label: string;
  automatic: boolean;
}

export interface VideoDetails extends VideoSummary {
  description: string;
  isLive: boolean;
  formats: MediaFormat[];
  playback: PlaybackOption[];
  downloads:DownloadOption[];
  subtitles: SubtitleTrack[];
}

export interface ErrorInfo {
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: ErrorInfo;
}

export interface StartDownloadRequest {
  videoId: string;
  optionId: string;
}

export interface DownloadProgress {
  percent: number;
  downloadByte?: number;
  totalBytes?:  number;
  speedBytesPerSecond?: number;
  etaSeconds?: number;
}

interface DownloadBase {
  id: string;
  videoId: string;
  title: string;
  optionId: string;
  kind: "video" | "audio";
  label: string;
  createdAt: string;
}

export type DownloadJob = 
  | (DownloadBase & { status: "queue" })
  | (DownloadBase & { status: "downloading"; progress: DownloadProgress})
  | (DownloadBase & { status: "processing" })
  | (DownloadBase & { status: "completed"; fileName: string; fileSizeBytes?: number})
  | (DownloadBase & { status: "failed"; error: ErrorInfo })
  | (DownloadBase & { status: "cancelled" });

export type DownloadStatus = DownloadJob["status"];

export type CompletedDownload = Extract<DownloadJob, { status: "completed" }>;