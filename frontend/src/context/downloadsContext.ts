import { createContext, useContext } from "react";
import type { DownloadJob, DownloadStatus } from "../types/api";

export interface DownloadsContextValue {
  jobs: DownloadJob[];
  start: (videoId: string, optionId: string) => Promise<DownloadJob>;
  cancel: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const DownloadsContext = createContext<DownloadsContextValue | null>(null);

const ACTIVE_STATUSES: ReadonlySet<DownloadStatus> = new Set<DownloadStatus>([
  "queued",
  "downloading",
  "processing",
]);

export function isActiveDownload(job: DownloadJob): boolean {
  return ACTIVE_STATUSES.has(job.status);
}

export function useDownloads(): DownloadsContextValue {
  const value = useContext(DownloadsContext);
  if (!value) {
    throw new Error("useDownloads must be used inside <DownloadsProvider>");
  }
  return value;
}