import type { ApiErrorBody } from "../types/api";
import { ApiError, isAbortError, isApiErrorCode } from "./errors";

type QueryParams = Record<string, string | number | undefined>;

interface RequestOptions {
  params?: QueryParams;
  signal?: AbortSignal;
}

function buildUrl(path: string, params?: QueryParams): string {
  const search = new URLSearchParams();
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        search.set(key, String(value));
      }
    }
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const err = value.error;
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof err.code === "string" &&
    typeof err.message === "string"
  );
}

export async function apiGet<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      headers: { Accept: "application/json" },
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError("BACKEND_UNREACHABLE", "Network request failed", 0);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    if (isApiErrorBody(body)) {
      const code = isApiErrorCode(body.error.code) ? body.error.code : "INTERNAL";
      throw new ApiError(code, body.error.message, response.status);
    }
    const code = response.status >= 500 ? "BACKEND_UNREACHABLE" : "INTERNAL";
    throw new ApiError(code, `Unexpected HTTP ${response.status}`, response.status);
  }

  return body as T;
}