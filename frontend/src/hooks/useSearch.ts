import { useCallback, useEffect, useState } from "react";
import type { SearchResponse } from "../types/api";
import { searchVideos } from "../api/search";
import { isAbortError } from "../api/errors";

export type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: SearchResponse }
  | { status: "error"; error: unknown };

type SettledRequest =
  | { key: string; ok: true; data: SearchResponse }
  | { key: string; ok: false; error: unknown };

export function useSearch(query: string): { state: SearchState; retry: () => void } {
  const q = query.trim();
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<SettledRequest | null>(null);

  const requestKey = `${attempt}:${q}`;

  useEffect(() => {
    if (q === "") return;

    const controller = new AbortController();
    searchVideos(q, controller.signal).then(
      (data) => setSettled({ key: requestKey, ok: true, data }),
      (error: unknown) => {
        if (isAbortError(error)) return;
        setSettled({ key: requestKey, ok: false, error });
      },
    );

    return () => controller.abort();
  }, [q, requestKey]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  let state: SearchState;
  if (q === "") {
    state = { status: "idle" };
  } else if (settled === null || settled.key !== requestKey) {
    state = { status: "loading" };
  } else if (settled.ok) {
    state = { status: "success", data: settled.data };
  } else {
    state = { status: "error", error: settled.error };
  }

  return { state, retry };
}