import type { SearchResponse } from "../types/api";
import { mockSearch } from "../mocks/search";
import { apiGet } from "./client";
import { isMocked } from "./config";

export function searchVideos(query: string, signal?: AbortSignal): Promise<SearchResponse> {
  if (isMocked("search")) {
    return mockSearch(query, signal);
  }
  return apiGet<SearchResponse>("/api/search", { params: { q: query }, signal });
}