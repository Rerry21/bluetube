import { useCallback, useEffect, useRef, useState } from "react";
import { isAbortError } from "../api/errors";

export type AsyncState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: unknown };

type Settled<T> =
  | { key: string; ok: true; data: T }
  | { key: string; ok: false; error: unknown };

export function useAsync<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
): { state: AsyncState<T>; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  const requestKey = key === null ? null : `${attempt}:${key}`;

  useEffect(() => {
    if (requestKey === null) {
      return;
    }

    const controller = new AbortController();
    loadRef.current(controller.signal).then(
      (data) => setSettled({ key: requestKey, ok: true, data }),
      (error: unknown) => {
        if (isAbortError(error)) {
          return;
        }
        setSettled({ key: requestKey, ok: false, error });
      },
    );

    return () => controller.abort();
  }, [requestKey]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  let state: AsyncState<T>;
  if (requestKey === null) {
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