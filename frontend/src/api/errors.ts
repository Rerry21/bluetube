export const API_ERROR_CODES = [
  "INVALID_QUERY",
  "INVALID_VIDEO_ID",
  "INVALID_URL",
  "VIDEO_UNAVAILABLE",
  "VIDEO_PRIVATE",
  "VIDEO_AGE_RESTRICTED",
  "VIDEO_REMOVED",
  "FORMAT_UNSUPPORTED",
  "SUBTITLE_UNAVAILABLE",
  "EXTRACTION_FAILED",
  "MEDIA_PROCESSING_FAILED",
  "UPSTREAM_NETWORK",
  "DOWNLOAD_NOT_FOUND",
  "DOWNLOAD_CANCELLED",
  "INTERNAL",
  "BACKEND_UNREACHABLE",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === "string" && (API_ERROR_CODES as readonly string[]).includes(value);
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  INVALID_QUERY: "Please enter a search between 1 and 200 characters.",
  INVALID_VIDEO_ID: "That doesn't look like a valid YouTube video.",
  INVALID_URL: "That link isn't a valid YouTube video link.",
  VIDEO_UNAVAILABLE: "This video is unavailable.",
  VIDEO_PRIVATE: "This video is private.",
  VIDEO_AGE_RESTRICTED: "This video is age-restricted and can't be played here.",
  VIDEO_REMOVED: "This video has been removed.",
  FORMAT_UNSUPPORTED: "That quality or format isn't supported for this video.",
  SUBTITLE_UNAVAILABLE: "Those subtitles aren't available.",
  EXTRACTION_FAILED: "BlueTube couldn't get data from YouTube. Try again in a moment.",
  MEDIA_PROCESSING_FAILED: "Something went wrong while preparing the video.",
  UPSTREAM_NETWORK: "Couldn't reach YouTube. Check your internet connection.",
  DOWNLOAD_NOT_FOUND: "That download no longer exists.",
  DOWNLOAD_CANCELLED: "The download was cancelled.",
  INTERNAL: "Something went wrong on the BlueTube server.",
  BACKEND_UNREACHABLE: "Can't reach the BlueTube backend. Is the Go server running?",
};

const RETRYABLE_CODES: ReadonlySet<ApiErrorCode> = new Set<ApiErrorCode>([
  "EXTRACTION_FAILED",
  "MEDIA_PROCESSING_FAILED",
  "UPSTREAM_NETWORK",
  "INTERNAL",
  "BACKEND_UNREACHABLE",
]);

export function isRetryable(error: unknown): boolean {
  return !(error instanceof ApiError) || RETRYABLE_CODES.has(error.code);
}

export function getErrorMessageForCode(code: string): string {
  return ERROR_MESSAGES[isApiErrorCode(code) ? code : "INTERNAL"];
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return ERROR_MESSAGES[error.code];
  }
  return "Something unexpected went wrong. Please try again.";
}