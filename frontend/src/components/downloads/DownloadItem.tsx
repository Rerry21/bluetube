import { useState } from "react";
import type { DownloadJob, DownloadStatus } from "../../types/api";
import { getDownloadFileUrl } from "../../api/downloads";
import { getErrorMessage, getErrorMessageForCode } from "../../api/errors";
import { isActiveDownload, useDownloads } from "../../context/downloadsContext";
import { formatBytes, formatDuration } from "../../utils/format";
import { Icon } from "../common/Icon";
import styles from "./Downloads.module.css";

interface DownloadItemProps {
  job: DownloadJob;
}

const STATUS_TEXT: Record<DownloadStatus, string> = {
  queued: "Queued",
  downloading: "Downloading",
  processing: "Processing",
  completed: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};

function describe(job: DownloadJob): string {
  switch (job.status) {
    case "queued":
      return "Waiting to start…";
    case "downloading": {
      const { downloadedBytes, totalBytes, speedBytesPerSecond, etaSeconds } = job.progress;
      const amount =
        downloadedBytes !== undefined && totalBytes !== undefined
          ? `${formatBytes(downloadedBytes)} of ${formatBytes(totalBytes)}`
          : undefined;
      const speed = speedBytesPerSecond !== undefined ? `${formatBytes(speedBytesPerSecond)}/s` : undefined;
      const eta = etaSeconds !== undefined ? `${formatDuration(etaSeconds)} left` : undefined;
      return [amount, speed, eta].filter((part): part is string => part !== undefined).join(" · ");
    }
    case "processing":
      return job.kind === "video" ? "Merging video and audio with FFmpeg…" : "Preparing audio file…";
    case "completed": {
      const size = formatBytes(job.fileSizeBytes);
      return size ? `${job.fileName} · ${size}` : job.fileName;
    }
    case "failed":
      return getErrorMessageForCode(job.error.code);
    case "cancelled":
      return "Download cancelled. Partial files were removed.";
    default: {
      const unhandled: never = job;
      return unhandled;
    }
  }
}

function progressPercent(job: DownloadJob): number | null {
  switch (job.status) {
    case "downloading":
      return job.progress.percent;
    case "completed":
      return 100;
    case "queued":
    case "processing":
      return null;
    default:
      return 0;
  }
}

export function DownloadItem({ job }: DownloadItemProps) {
  const { start, cancel, remove } = useDownloads();
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setWorking(true);
    setActionError(null);
    try {
      await action();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  const percent = progressPercent(job);
  const showBar = job.status !== "failed" && job.status !== "cancelled";

  return (
    <div className={styles.item}>
      <div className={styles.itemHeader}>
        <span className={styles.itemLabel}>{job.label}</span>
        <span className={`${styles.status} ${styles[job.status]}`}>
          {STATUS_TEXT[job.status]}
          {job.status === "downloading" && ` · ${Math.floor(job.progress.percent)}%`}
        </span>
      </div>

      {showBar && (
        <div className={styles.track}>
          {percent === null ? (
            <div className={styles.indeterminate} />
          ) : (
            <div className={styles.fill} style={{ width: `${percent}%` }} />
          )}
        </div>
      )}

      <p className={job.status === "failed" ? `${styles.details} ${styles.detailsError}` : styles.details}>
        {describe(job)}
      </p>

      {actionError && <p className={styles.error}>{actionError}</p>}

      <div className={styles.actions}>
        {isActiveDownload(job) && (
          <button
            type="button"
            className={styles.secondary}
            disabled={working}
            onClick={() => run(() => cancel(job.id))}
          >
            Cancel
          </button>
        )}

        {job.status === "completed" && (
          <a className={styles.primary} href={getDownloadFileUrl(job)} download={job.fileName}>
            <Icon name="download" size={18} />
            Save file
          </a>
        )}

        {job.status === "failed" && (
          <button
            type="button"
            className={styles.primary}
            disabled={working}
            onClick={() =>
              run(async () => {
                await start(job.videoId, job.optionId);
                await remove(job.id);
              })
            }
          >
            Retry
          </button>
        )}

        {!isActiveDownload(job) && (
          <button
            type="button"
            className={styles.secondary}
            disabled={working}
            onClick={() => run(() => remove(job.id))}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}