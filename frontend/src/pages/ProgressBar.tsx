import { useState, type CSSProperties } from "react";
import styles from "./VideoPlayer.module.css";

interface ProgressBarProps {
    currentTime: number;
    duration: number;
    bufferedEnd: number;
    onSeek: (seconds: number) => void;
}

const percent = (value: number, total: number) =>
    total > 0 ? Math.min(Math.max((value / total) * 100, 0), 100) : 0;

export function ProgressBarProps({ currentTime, duration, bufferedEnd, onSeek}: ProgressBarProps) {
    const [dragValue, setDragValue] = useState<number | null>(null);
    const shown = dragValue ?? currentTime;

    function commit() {
        if (dragValue !== null) {
            onSeek(dragValue);
            setDragValue(null);
        }
    }

    const trackStyle = {
        "--played": `${percent(shown, duration)}%`,
        "--buffered": `${percent(Math.max(bufferedEnd, shown), duration)}%`,
    } as CSSProperties;

      return (
    <input
      type="range"
      className={styles.progress}
      style={trackStyle}
      min={0}
      max={duration > 0 ? duration : 0}
      step={0.1}
      value={duration > 0 ? shown : 0}
      disabled={duration <= 0}
      aria-label="Seek"
      onChange={(event) => setDragValue(Number(event.target.value))}
      onPointerUp={commit}
      onPointerCancel={commit}
      onKeyUp={commit}
    />
  );
}