import { useParams } from "react-router";
import type { VideoDetails } from "../types/api";
import { getErrorMessage, isRetryable } from "../api/errors";
import { ErrorMessage } from "../components/common/ErrorMessage";
import { Spinner } from "../components/common/Spinner";
import { VideoPlayer } from "../components/player/VideoPlayer";
import { FormatsPanel } from "../components/video/FormatsPanel";
import { VideoInfo } from "../components/video/VideoInfo";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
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
  useDocumentTitle(video.title);

  return (
    <div className={styles.layout}>
      <VideoPlayer key={video.id} video={video} />
      <VideoInfo video={video} />
      <FormatsPanel video={video} />
    </div>
  );
}