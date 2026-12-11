import type { DownloadJob, StartDownloadRequest } from "../types/api";
import { ApiError } from "../api/errors";
import { delay } from "./delay";
import { mockGetVideo } from "./video";

interface MockJob {
  id: string;
  videoId: string;
  title: string;
  optionId: string;
  kind: "video" | "audio";
  label: string;
  ext: string;
  createdAt: string;
  startedAt: number;
  totalBytes: number;
  downloadSeconds: number;
  failAt?: number;
  cancelled: boolean;
}

const QUEUE_SECONDS = 1;
const PROCESS_SECONDS = 2;
const FALLBACK_BYTES = 40 * 1024 * 1024;
const FAILING_OPTION_ID = "249";

const jobs = new Map<string, MockJob>();
let nextId = 1;

function safeFileName(text: string): string {
  const cleaned = [...text]
    .filter((char) => char.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(char))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || "video";
}

function snapshot(job: MockJob, now: number): DownloadJob {
  const base = {
    id: job.id,
    videoId: job.videoId,
    title: job.title,
    optionId: job.optionId,
    kind: job.kind,
    label: job.label,
    createdAt: job.createdAt,
  };

  if (job.cancelled) {
    return { ...base, status: "cancelled" };
  }

  const elapsed = (now - job.startedAt) / 1000 - QUEUE_SECONDS;
  if (elapsed < 0) {
    return { ...base, status: "queued" };
  }

  const fraction = Math.min(elapsed / job.downloadSeconds, 1);
  if (job.failAt !== undefined && fraction >= job.failAt) {
    return {
      ...base,
      status: "failed",
      error: { code: "UPSTREAM_NETWORK", message: "simulated network failure" },
    };
  }

  if (fraction < 1) {
    return {
      ...base,
      status: "downloading",
      progress: {
        percent: fraction * 100,
        downloadedBytes: Math.round(job.totalBytes * fraction),
        totalBytes: job.totalBytes,
        speedBytesPerSecond: Math.round(job.totalBytes / job.downloadSeconds),
        etaSeconds: Math.ceil((1 - fraction) * job.downloadSeconds),
      },
    };
  }

  if (job.kind === "video" && elapsed < job.downloadSeconds + PROCESS_SECONDS) {
    return { ...base, status: "processing" };
  }

  return {
    ...base,
    status: "completed",
    fileName: `${safeFileName(job.title)} [${job.label.split(" ")[0]}].${job.ext}`,
    fileSizeBytes: job.totalBytes,
  };
}

function findJob(id: string): MockJob {
  const job = jobs.get(id);
  if (!job) {
    throw new ApiError("DOWNLOAD_NOT_FOUND", "no such download", 404);
  }
  return job;
}

export async function mockStartDownload(request: StartDownloadRequest): Promise<DownloadJob> {
  const video = await mockGetVideo(request.videoId);
  const option = video.downloads.find((candidate) => candidate.id === request.optionId);
  if (!option) {
    throw new ApiError("FORMAT_UNSUPPORTED", "unknown download option", 400);
  }

  const now = Date.now();
  const job: MockJob = {
    id: `mock-${nextId++}`,
    videoId: video.id,
    title: video.title,
    optionId: option.id,
    kind: option.kind,
    label: option.label,
    ext: option.kind === "audio" && option.ext === "webm" ? "opus" : option.ext,
    createdAt: new Date(now).toISOString(),
    startedAt: now,
    totalBytes: option.fileSizeBytes ?? FALLBACK_BYTES,
    downloadSeconds: option.kind === "audio" ? 5 : 10,
    failAt: option.id === FAILING_OPTION_ID ? 0.45 : undefined,
    cancelled: false,
  };

  jobs.set(job.id, job);
  return snapshot(job, now);
}

export async function mockGetDownload(id: string, signal?: AbortSignal): Promise<DownloadJob> {
  await delay(150, signal);
  return snapshot(findJob(id), Date.now());
}

export async function mockCancelDownload(id: string): Promise<void> {
  await delay(200);
  const job = findJob(id);
  const status = snapshot(job, Date.now()).status;
  if (status === "queued" || status === "downloading" || status === "processing") {
    job.cancelled = true;
  } else {
    jobs.delete(id);
  }
}