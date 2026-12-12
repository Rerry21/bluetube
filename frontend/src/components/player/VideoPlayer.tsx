import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlaybackOption, SubtitleTrack, VideoDetails } from "../../types/api";
import { getStreamSource } from "../../api/stream";
import { getSubtitleUrl } from "../../api/subtitles";
import { usePlayer } from "../../hooks/usePlayer";
import { usePlayerShortcuts, type ShortcutAction } from "../../hooks/usePlayerShortcuts";
import { Icon } from "../common/Icon";
import { PlayerControls } from "./PlayerControls";
import { SettingsMenu, qualityLabel, speedLabel } from "./SettingsMenu";
import styles from "./VideoPlayer.module.css";

const HIDE_CONTROLS_AFTER_MS = 2500;
const NOTICE_MS = 3000;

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

function preferredSubtitle(tracks: SubtitleTrack[]): SubtitleTrack | null {
  return tracks.find((track) => !track.automatic) ?? tracks[0] ?? null;
}

export function VideoPlayer({ video }: VideoPlayerProps) {
  const initialOption = useMemo(() => pickDefaultOption(video.playback), [video.playback]);

  if (!initialOption) {
    return (
      <div className={styles.unavailable}>
        <Icon name="error" size={40} />
        <span>This video has no format the browser can play.</span>
      </div>
    );
  }

  return <PlayerView video={video} initialOption={initialOption} />;
}

interface PlayerViewProps {
  video: VideoDetails;
  initialOption: PlaybackOption;
}

function PlayerView({ video, initialOption }: PlayerViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const noticeTimer = useRef<number | undefined>(undefined);

  const [option, setOption] = useState(initialOption);
  const [subtitle, setSubtitle] = useState<SubtitleTrack | null>(null);
  const [lastSubtitle, setLastSubtitle] = useState<SubtitleTrack | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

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

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  useEffect(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    const activeIndex = subtitle ? video.subtitles.findIndex((track) => track.id === subtitle.id) : -1;
    Array.from(element.textTracks).forEach((track, index) => {
      track.mode = index === activeIndex ? "showing" : "disabled";
    });
  }, [subtitle, video.subtitles, videoRef, source.url]);

  function changeQuality(next: PlaybackOption) {
    if (next.id === option.id) {
      return;
    }
    const nextSource = getStreamSource(video.id, next, state.currentTime);
    if (nextSource.url !== source.url) {
      actions.prepareSwitch(nextSource.seekMode);
    }
    setOption(next);
    showNotice(`Quality: ${qualityLabel(next)}`);
  }

  function changeSpeed(speed: number) {
    actions.setPlaybackRate(speed);
    showNotice(`Speed: ${speedLabel(speed)}`);
  }

  function changeSubtitle(track: SubtitleTrack | null) {
    setSubtitle(track);
    if (track) {
      setLastSubtitle(track);
    }
    showNotice(track ? `Subtitles: ${track.label}` : "Subtitles off");
  }

  function toggleSubtitles() {
    changeSubtitle(subtitle ? null : (lastSubtitle ?? preferredSubtitle(video.subtitles)));
  }

  function handleTrackError(track: SubtitleTrack) {
    if (subtitle?.id === track.id) {
      setSubtitle(null);
    }
    showNotice(`Couldn't load ${track.label} subtitles.`);
  }

  function seekBy(delta: number) {
    actions.seek(state.currentTime + delta);
    showNotice(`${delta > 0 ? "+" : "−"}${Math.abs(delta)}s`);
    wake();
  }

  function changeVolume(delta: number) {
    const next = Math.min(1, Math.max(0, (state.muted ? 0 : state.volume) + delta));
    actions.setVolume(next);
    showNotice(`Volume ${Math.round(next * 100)}%`);
  }

  const hasSubtitles = video.subtitles.length > 0;

  const shortcuts: Record<ShortcutAction, () => void> = {
    togglePlay: actions.togglePlay,
    seekBack: () => seekBy(-5),
    seekForward: () => seekBy(5),
    seekBackLong: () => seekBy(-10),
    seekForwardLong: () => seekBy(10),
    volumeUp: () => changeVolume(0.1),
    volumeDown: () => changeVolume(-0.1),
    toggleMute: actions.toggleMute,
    toggleFullscreen: actions.toggleFullscreen,
    toggleSubtitles: () => {
      if (hasSubtitles) {
        toggleSubtitles();
      }
    },
  };

  usePlayerShortcuts({
    handlers: shortcuts,
    onSeekFraction: (fraction) => {
      if (state.duration > 0) {
        actions.seek(fraction * state.duration);
        wake();
      }
    },
  });

  const showControls = !state.playing || active || menuOpen;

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
      >
        {video.subtitles.map((track) => (
          <track
            key={track.id}
            kind="subtitles"
            src={getSubtitleUrl(video.id, track)}
            srcLang={track.language}
            label={track.label}
            onError={() => handleTrackError(track)}
          />
        ))}
      </video>

      {notice && <div className={styles.notice}>{notice}</div>}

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
        extra={
          <>
            <button
              type="button"
              className={subtitle ? `${styles.button} ${styles.ccActive}` : styles.button}
              onClick={toggleSubtitles}
              disabled={!hasSubtitles}
              aria-pressed={subtitle !== null}
              aria-label={hasSubtitles ? "Subtitles" : "No subtitles available"}
              title={hasSubtitles ? "Subtitles" : "No subtitles available"}
            >
              <Icon name="subtitles" />
            </button>
            <SettingsMenu
              open={menuOpen}
              onOpenChange={setMenuOpen}
              qualities={video.playback}
              quality={option}
              onQualityChange={changeQuality}
              speed={state.playbackRate}
              onSpeedChange={changeSpeed}
              subtitles={video.subtitles}
              subtitle={subtitle}
              onSubtitleChange={changeSubtitle}
            />
          </>
        }
      />
    </div>
  );
}