import { useState } from "react";
import type { DownloadOption, VideoDetails } from "../../types/api";
import { getErrorMessage } from "../../api/errors";
import { isActiveDownload, useDownloads } from "../../context/downloadsContext";
import { Icon } from "../common/Icon";
import { sizeLabel } from "../video/FormatTable";
import { DownloadItem } from "./DownloadItem";
import styles from "./Downloads.module.css";

interface DownloadPanelProps {
  video: VideoDetails;
}

export function DownloadPanel({ video }: DownloadPanelProps) {
  const { jobs, start } = useDownloads();
  const [pendingOptionId, setPendingOptionId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const videoJobs = jobs.filter((job) => job.videoId === video.id);
  const busyOptionIds = new Set(videoJobs.filter(isActiveDownload).map((job) => job.optionId));

  async function handleStart(option: DownloadOption) {
    setPendingOptionId(option.id);
    setStartError(null);
    try {
      await start(video.id, option.id);
    } catch (error) {
      setStartError(getErrorMessage(error));
    } finally {
      setPendingOptionId(null);
    }
  }

  if (video.downloads.length === 0) {
    return <p className={styles.empty}>No downloadable formats were found for this video.</p>;
  }

  return (
    <div className={styles.panel}>
      {videoJobs.length > 0 && (
        <ul className={styles.jobs}>
          {videoJobs.map((job) => (
            <li key={job.id}>
              <DownloadItem job={job} />
            </li>
          ))}
        </ul>
      )}

      {startError && (
        <p className={styles.error} role="alert">
          {startError}
        </p>
      )}

      <div className={styles.groups}>
        <OptionGroup
          title="Video + audio"
          options={video.downloads.filter((option) => option.kind === "video")}
          busyOptionIds={busyOptionIds}
          pendingOptionId={pendingOptionId}
          onStart={handleStart}
        />
        <OptionGroup
          title="Audio only"
          options={video.downloads.filter((option) => option.kind === "audio")}
          busyOptionIds={busyOptionIds}
          pendingOptionId={pendingOptionId}
          onStart={handleStart}
        />
      </div>
    </div>
  );
}

interface OptionGroupProps {
  title: string;
  options: DownloadOption[];
  busyOptionIds: ReadonlySet<string>;
  pendingOptionId: string | null;
  onStart: (option: DownloadOption) => void;
}

function OptionGroup({ title, options, busyOptionIds, pendingOptionId, onStart }: OptionGroupProps) {
  return (
    <div>
      <h3 className={styles.groupTitle}>{title}</h3>
      {options.length === 0 ? (
        <p className={styles.empty}>None available.</p>
      ) : (
        <ul className={styles.options}>
          {options.map((option) => {
            const pending = pendingOptionId === option.id;
            const busy = busyOptionIds.has(option.id);
            return (
              <li key={option.id} className={styles.option}>
                <span className={styles.optionLabel}>{option.label}</span>
                <span className={styles.optionSize}>{sizeLabel(option)}</span>
                <button
                  type="button"
                  className={styles.downloadButton}
                  disabled={pending || busy}
                  onClick={() => onStart(option)}
                >
                  <Icon name="download" size={18} />
                  {pending ? "Starting…" : busy ? "In progress" : "Download"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}