import type { SearchResponce } from "../types/api";
import { ApiError } from "../api/errors";
import { MOCK_VIDEOS } from "./data";
import { delay } from "./delay";

export async function mockSearch(query: string, signal?: AbortSignal): Promise<SearchResponce> {
    const q = query.trim();
    const magic = q.toLowerCase();

    await delay(magic === "slow" ? 3000 : 600, signal);

    if (q.length === 0 || q.length > 200) {
        throw new ApiError("INVALID_QUERY", "query must be 1-200 characters", 400);
    }
    if (magic === "error") {
        throw new ApiError("EXTRACTION_FAILED", "simulated yt-dlp failure", 502);
    }
    if (magic === "empty") {
        return { query: q, results: [] };
    }
    return { query: q, results: MOCK_VIDEOS };
}