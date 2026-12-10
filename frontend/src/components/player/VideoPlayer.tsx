import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlaybackOption, VideoDetails } from "../../types/api";
import { getStreamSource } from "../../api/stream";
import { usePlayer } from "../../hooks/usePlayer";
import { Icon } from "../common/Icon";
import { PlayerControls } from "./PlayerControls";
import styles from "./VideoPlayer.module.css";

const HIDE_CONTROLS_AFTER_MS = 2500;

interface VideoPlayerProps {
  video: VideoDetails;
}

function pickDefaultOption(options: PlaybackOption[]): PlaybackOption | undefined {
  return (
    options.find((option) => option.container === "mp4" && option.height <= 720) ??
    options.find((option) => option.height <= 720) ??
    options.at(-1)
  );
}

export function VideoPlayer({ video }: VideoPlayerProps) {
  const option = useMemo(() => pickDefaultOption(video.playback), [video.playback]);

  if (!option) {
    return (
      <div className={styles.unavailable}>
        <Icon name="error" size={40} />
        <span>This video has no format the browser can play.</span>
      </div>
    );
  }

  return <PlayerView video={video} option={option} />;
}

interface PlayerViewProps {
  video: VideoDetails;
  option: PlaybackOption;
}

function PlayerView({ video, option }: PlayerViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const [active, setActive] = useState(true);

  const { videoRef, source, videoProps, state, actions } = usePlayer({
    containerRef,
    knownDuration: video.durationSeconds,
    getSource: (start) => getStreamSource(video.id, option, start),
  });

  const wake = useCallback(() => {
    setActive(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setActive(false), HIDE_CONTROLS_AFTER_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  const showControls = !state.playing || active;

  return (
    <div
      ref={containerRef}
      className={showControls ? styles.player : `${styles.player} ${styles.idle}`}
      onMouseMove={wake}
      onMouseLeave={() => setActive(false)}
    >
      <video
        ref={videoRef}
        className={styles.video}
        src={source.url}
        poster={video.thumbnail || undefined}
        preload="metadata"
        playsInline
        onClick={actions.togglePlay}
        onDoubleClick={actions.toggleFullscreen}
        {...videoProps}
      />

      {state.error ? (
        <div className={styles.center}>
          <div className={styles.errorBox}>
            <Icon name="error" size={32} />
            <span>{state.error}</span>
          </div>
        </div>
      ) : state.waiting ? (
        <div className={styles.center}>
          <span className={styles.spinner} aria-label="Loading" />
        </div>
      ) : (
        !state.playing && (
          <button
            type="button"
            className={styles.bigPlay}
            onClick={actions.togglePlay}
            aria-label="Play"
          >
            <Icon name="play" size={44} />
          </button>
        )
      )}

      <PlayerControls
        state={state}
        actions={actions}
        visible={showControls}
        qualityLabel={option.label}
      />
    </div>
  );
}