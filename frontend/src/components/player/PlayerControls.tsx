import type { PlayerActions, PlayerState } from "../../hooks/usePlayer";
import { formatDuration } from "../../utils/format";
import { Icon } from "../common/Icon";
import { ProgressBar } from "./ProgressBar";
import styles from "./VideoPlayer.module.css";

interface PlayerControlsProps {
    state: PlayerState;
    actions: PlayerActions;
    visible: boolean;
    qualityLabel: String;
}

const clock = (seconds: number) => formatDuration(seconds) ?? "0.00";

export function PlayerControls({ state, actions,visible, qualityLabel}: PlayerControlsProps) {
    const silent = state.muted || state.volume === 0;

  return (
    <div className={visible ? styles.controls : `${styles.controls} ${styles.hidden}`}>
      <ProgressBar
        currentTime={state.currentTime}
        duration={state.duration}
        bufferedEnd={state.bufferedEnd}
        onSeek={actions.seek}
      />

      <div className={styles.bar}>
        <button
          type="button"
          className={styles.button}
          onClick={actions.togglePlay}
          aria-label={state.playing ? "Pause" : "Play"}
        >
          <Icon name={state.playing ? "pause" : "play"} />
        </button>

        <div className={styles.volume}>
          <button
            type="button"
            className={styles.button}
            onClick={actions.toggleMute}
            aria-label={silent ? "Unmute" : "Mute"}
          >
            <Icon name={silent ? "volumeOff" : "volumeUp"} />
          </button>
          <input
            type="range"
            className={styles.volumeSlider}
            min={0}
            max={1}
            step={0.05}
            value={silent ? 0 : state.volume}
            onChange={(event) => actions.setVolume(Number(event.target.value))}
            aria-label="Volume"
          />
        </div>

        <span className={styles.time}>
          {clock(state.currentTime)} / {clock(state.duration)}
        </span>

        <span className={styles.spacer} />

        <span className={styles.qualityTag}>{qualityLabel}</span>

        <button
          type="button"
          className={styles.button}
          onClick={actions.toggleFullscreen}
          aria-label={state.fullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          <Icon name={state.fullscreen ? "fullscreenExit" : "fullscreen"} />
        </button>
      </div>
    </div>
  );
}