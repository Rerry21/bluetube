import type { VideoDetail } from "../types/api";
import { mockGetVideo } from "../mocks/video";
import { apiGet } from "./client";
import { USE_MOCKS } from "./config";

export function getVideo(videoId: string, signal?: AbortSignal): Promise<VideoDetails> {
    if (USE_MOCKS) {
        return mockGetVideo(videoId, signal);
    }
    return apiGet<VideoDetail>(`/api/video/${encodeURIComponent(videoId)}`, { signal });
}