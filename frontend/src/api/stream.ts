import type { PlaybackOption } from "../types/api";
import { isMocked } from "./config";

export type SeekMode = "native" | "restart";

export interface StreamSource {
  url: string;
  seekMode: SeekMode;
}

export const MOCK_STREAM_URL = "/sample.mp4";

export function getStreamSource(
  videoId: string,
  option: PlaybackOption,
  startSeconds: number,
): StreamSource {
  if (isMocked("stream")) {
    return { url: MOCK_STREAM_URL, seekMode: "native" };
  }

  const params = new URLSearchParams({ option: option.id });
  if (option.mode === "remux" && startSeconds > 0) {
    params.set("start", startSeconds.toFixed(2));
  }

  return {
    url: `/api/videos/${encodeURIComponent(videoId)}/stream?${params.toString()}`,
    seekMode: option.mode === "direct" ? "native" : "restart",
  };
}