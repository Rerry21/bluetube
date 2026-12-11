import type { CompletedDownload, DownloadJob, StartDownloadRequest } from "../types/api";
import { mockCancelDownload, mockGetDownload, mockStartDownload } from "../mocks/downloads";
import { apiDelete, apiGet, apiPost } from "./client";
import { USE_MOCKS } from "./config";
import { MOCK_STREAM_URL } from "./stream";

const downloadPath = (id: string) => `/api/downloads/${encodeURIComponent(id)}`;

export function startDownload(request: StartDownloadRequest): Promise<DownloadJob> {
  if (USE_MOCKS) {
    return mockStartDownload(request);
  }
  return apiPost<DownloadJob>("/api/downloads", request);
}

export function getDownload(id: string, signal?: AbortSignal): Promise<DownloadJob> {
  if (USE_MOCKS) {
    return mockGetDownload(id, signal);
  }
  return apiGet<DownloadJob>(downloadPath(id), { signal });
}

export function cancelDownload(id: string): Promise<void> {
  if (USE_MOCKS) {
    return mockCancelDownload(id);
  }
  return apiDelete(downloadPath(id));
}

export function getDownloadFileUrl(job: CompletedDownload): string {
  if (USE_MOCKS) {
    return MOCK_STREAM_URL;
  }
  return `${downloadPath(job.id)}/file`;
}