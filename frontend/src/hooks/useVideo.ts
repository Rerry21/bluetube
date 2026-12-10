import type { VideoDetails } from "../types/api";
import { getVideo } from "../api/video";
import { ApiError } from "../api/errors";
import { isValidVideoId } from "../utils/youtube";
import { useAsync, type AsyncState } from "./useAsync";

export type VideoState = AsyncState<VideoDetails>;

export function useVideo(videoId: string): { state: VideoState; retry: () => void } {
  const valid = isValidVideoId(videoId);
  const result = useAsync(valid ? `video:${videoId}` : null, (signal) => getVideo(videoId, signal));

  if (!valid) {
    return {
      state: { status: "error", error: new ApiError("INVALID_VIDEO_ID", "invalid video id", 400) },
      retry: result.retry,
    };
  }
  return result;
}