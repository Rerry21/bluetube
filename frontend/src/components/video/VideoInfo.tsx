import { useState } from "react";
import type { VideoDetail } from "../../types/api";
import { formatDuration, formatUploadDate, formatViews } from "../../utils/format";
import styles from "./VideoInfo.module.css";

interface VideoInfoProps {
    video: VideoDetail;
}

export function VideoDetail({ video }: VideoInfoProps) {
    const [expanded, setExpanded] = useState(false);

    const meta = [
        formatViews(video.viewCount),
        formatUploadDate(video.uploadDate),
        formatDuration(video.durationSeconds),
    ].filter((part): part is string => part !== undefined);

    const description = video.description.trim();
    const isLong = description.length > 200 || description.split("\n").length > 3;

  return (
    <div className={styles.info}>
      <h1 className={styles.title}>{video.title}</h1>

      <div className={styles.channelRow}>
        <span className={styles.avatar} aria-hidden="true">
          {video.channel.charAt(0).toUpperCase()}
        </span>
        <span className={styles.channel}>{video.channel}</span>
        <a href={video.url} target="_blank" rel="noreferrer" className={styles.external}>
          Open on YouTube
        </a>
      </div>

      <div className={styles.descriptionBox}>
        {meta.length > 0 && <p className={styles.meta}>{meta.join(" • ")}</p>}
        <p className={expanded ? styles.description : `${styles.description} ${styles.clamped}`}>
          {description || "No description."}
        </p>
        {isLong && (
          <button type="button" className={styles.toggle} onClick={() => setExpanded((e) => !e)}>
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    </div>
  );
}