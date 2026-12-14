import type { VideoDetails } from "../types/api";
import { mockGetVideo } from "../mocks/video";
import { apiGet } from "./client";
import { isMocked } from "./config";

export function getVideo(videoId: string, signal?: AbortSignal): Promise<VideoDetails> {
    if (isMocked("video")) {
        return mockGetVideo(videoId, signal);
    }
    return apiGet<VideoDetails>(`/api/videos/${encodeURIComponent(videoId)}`, { signal });
}