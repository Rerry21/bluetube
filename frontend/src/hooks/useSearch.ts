import type { SearchResponse } from "../types/api";
import { searchVideos } from "../api/search";
import { useAsync, type AsyncState} from "./useAsync"

export type SearchState = AsyncState<SearchResponse>;

export function useSearch(query: string): { state: SearchState; retry: () => void} {
  const q = query.trim();
  return useAsync(q === "" ? null : `search:${q}`, (signal) => searchVideos(q, signal));
}