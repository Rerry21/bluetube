import type { ApiErrorBody } from "../types/api";
import { ApiError, isAbortError, isApiErrorCode } from "./errors";

type QueryParams = Record<string, string | number | undefined>;

type HttpMethod = "GET" | "POST" | "DELETE";

interface RequestOptions {
  params?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
}

type NoBodyOptions = Omit<RequestOptions, "body">;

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

async function apiRequest<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.params), {
      method,
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError("BACKEND_UNREACHABLE", "Network request failed", 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (isApiErrorBody(data)) {
      const code = isApiErrorCode(data.error.code) ? data.error.code : "INTERNAL";
      throw new ApiError(code, data.error.message, response.status);
    }
    const code = response.status >= 500 ? "BACKEND_UNREACHABLE" : "INTERNAL";
    throw new ApiError(code, `Unexpected HTTP ${response.status}`, response.status);
  }

  return data as T;
}

export function apiGet<T>(path: string, options: NoBodyOptions = {}): Promise<T> {
  return apiRequest<T>("GET", path, options);
}

export function apiPost<T>(path: string, body: unknown, options: NoBodyOptions = {}): Promise<T> {
  return apiRequest<T>("POST", path, { ...options, body });
}

export function apiDelete(path: string, options: NoBodyOptions = {}): Promise<void> {
  return apiRequest<void>("DELETE", path, options);
}