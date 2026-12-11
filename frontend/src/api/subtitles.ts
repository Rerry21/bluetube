import type { SubtitleTrack } from "../types/api";
import { USE_MOCKS } from "./config";

export const MOCK_SUBTITLES_URL = "/sample.vtt";

export function getSubtitleUrl(videoId: string, track: SubtitleTrack): string {
    if (USE_MOCKS) {
        return MOCK_SUBTITLES_URL;
    }
    return `/api/video/${encodeURIComponent(videoId)}/subtitles/${encodeURIComponent(track.id)}`;
}