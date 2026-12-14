import type { CompletedDownload, DownloadJob, StartDownloadRequest } from "../types/api";
import { mockCancelDownload, mockGetDownload, mockStartDownload } from "../mocks/downloads";
import { apiDelete, apiGet, apiPost } from "./client";
import { isMocked } from "./config";
import { MOCK_STREAM_URL } from "./stream";

const downloadPath = (id: string) => `/api/downloads/${encodeURIComponent(id)}`;

export function startDownload(request: StartDownloadRequest): Promise<DownloadJob> {
  if (isMocked("downloads")) {
    return mockStartDownload(request);
  }
  return apiPost<DownloadJob>("/api/downloads", request);
}

export function getDownload(id: string, signal?: AbortSignal): Promise<DownloadJob> {
  if (isMocked("downloads")) {
    return mockGetDownload(id, signal);
  }
  return apiGet<DownloadJob>(downloadPath(id), { signal });
}

export function cancelDownload(id: string): Promise<void> {
  if (isMocked("downloads")) {
    return mockCancelDownload(id);
  }
  return apiDelete(downloadPath(id));
}

export function getDownloadFileUrl(job: CompletedDownload): string {
  if (isMocked("downloads")) {
    return MOCK_STREAM_URL;
  }
  return `${downloadPath(job.id)}/file`;
}