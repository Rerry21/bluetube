import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { DownloadJob } from "../types/api";
import { cancelDownload, getDownload, startDownload } from "../api/downloads";
import { ApiError, isAbortError } from "../api/errors";
import { DownloadsContext, isActiveDownload, type DownloadsContextValue } from "./downloadsContext";

const POLL_INTERVAL_MS = 1000;

function upsert(jobs: DownloadJob[], job: DownloadJob): DownloadJob[] {
  const index = jobs.findIndex((existing) => existing.id === job.id);
  if (index === -1) {
    return [job, ...jobs];
  }
  if (!isActiveDownload(jobs[index])) {
    return jobs;
  }
  const next = [...jobs];
  next[index] = job;
  return next;
}

function asCancelled(job: DownloadJob): DownloadJob {
  const { id, videoId, title, optionId, kind, label, createdAt } = job;
  return { id, videoId, title, optionId, kind, label, createdAt, status: "cancelled" };
}

const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.code === "DOWNLOAD_NOT_FOUND";

export function DownloadsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<DownloadJob[]>([]);

  const activeKey = jobs
    .filter(isActiveDownload)
    .map((job) => job.id)
    .join(",");

  useEffect(() => {
    if (activeKey === "") {
      return;
    }
    const ids = activeKey.split(",");
    const controller = new AbortController();

    const poll = () => {
      for (const id of ids) {
        getDownload(id, controller.signal).then(
          (job: DownloadJob) => setJobs((current) => upsert(current, job)),
          (error: unknown) => {
            if (isAbortError(error)) {
              return;
            }
            if (isNotFound(error)) {
              setJobs((current) => current.filter((job) => job.id !== id));
            }
          },
        );
      }
    };

    const timer = window.setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [activeKey]);

  const start = useCallback(async (videoId: string, optionId: string) => {
    const job = await startDownload({ videoId, optionId });
    setJobs((current) => upsert(current, job));
    return job;
  }, []);

  const cancel = useCallback(async (id: string) => {
    await cancelDownload(id);
    setJobs((current) =>
      current.map((job) => (job.id === id && isActiveDownload(job) ? asCancelled(job) : job)),
    );
  }, []);

  const remove = useCallback(async (id: string) => {
    try {
      await cancelDownload(id);
    } catch (error) {
      if (!isNotFound(error)) {
        throw error;
      }
    }
    setJobs((current) => current.filter((job) => job.id !== id));
  }, []);

  const value = useMemo<DownloadsContextValue>(
    () => ({ jobs, start, cancel, remove }),
    [jobs, start, cancel, remove],
  );

  return <DownloadsContext.Provider value={value}>{children}</DownloadsContext.Provider>;
}