import { useState } from "react";
import { Link } from "react-router";
import type { VideoSummary } from "../../types/api";
import { formatDuration, formatUploadDate, formatViews } from "../../utils/format";
import { Icon } from "../common/Icon";
import styles from "./VideoCard.module.css";

interface VideoCardProps {
  video: VideoSummary;
}

export function VideoCard({ video }: VideoCardProps) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  const duration = formatDuration(video.durationSeconds);
  const meta = [formatViews(video.viewCount), formatUploadDate(video.uploadDate)].filter(
    (part): part is string => part !== undefined,
  );
  const showThumbnail = video.thumbnail !== "" && !thumbnailFailed;

  return (
    <Link to={`/watch/${video.id}`} className={styles.card}>
      <div className={styles.thumbnail}>
        {showThumbnail ? (
          <img
            src={video.thumbnail}
            alt=""
            loading="lazy"
            onError={() => setThumbnailFailed(true)}
          />
        ) : (
          <div className={styles.placeholder}>
            <Icon name="play" size={40} />
          </div>
        )}
        {duration && <span className={styles.duration}>{duration}</span>}
      </div>

      <div className={styles.info}>
        <h3 className={styles.title} title={video.title}>
          {video.title}
        </h3>
        <p className={styles.channel}>{video.channel}</p>
        {meta.length > 0 && <p className={styles.meta}>{meta.join(" • ")}</p>}
      </div>
    </Link>
  );
}