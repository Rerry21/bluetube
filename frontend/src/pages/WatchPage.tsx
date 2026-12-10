import { useParams } from "react-router";
import type { VideoDetails } from "../types/api";
import { getErrorMessage, isRetryable } from "../api/errors";
import { ErrorMessage } from "../components/common/ErrorMessage";
import { Icon } from "../components/common/Icon";
import { Spinner } from "../components/common/Spinner";
import { FormatsPanel } from "../components/video/FormatsPanel";
import { VideoInfo } from "../components/video/VideoInfo";
import { useVideo } from "../hooks/useVideo";
import styles from "./WatchPage.module.css";

export function WatchPage() {
  const { videoId = "" } = useParams<"videoId">();
  const { state, retry } = useVideo(videoId);

  switch (state.status) {
    case "idle":
    case "loading":
      return <Spinner label="Loading video…" />;

    case "error":
      return (
        <ErrorMessage
          title="Can't open this video"
          message={getErrorMessage(state.error)}
          onRetry={isRetryable(state.error) ? retry : undefined}
        />
      );

    case "success":
      return <WatchLayout video={state.data} />;

    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

function WatchLayout({ video }: { video: VideoDetails }) {
  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <div className={styles.player}>
          {video.thumbnail && <img src={video.thumbnail} alt="" className={styles.poster} />}
          <div className={styles.overlay}>
            <Icon name="play" size={56} />
            <span>Player arrives in Step 5</span>
          </div>
        </div>
        <VideoInfo video={video} />
        <FormatsPanel video={video} />
      </div>
    </div>
  );
}