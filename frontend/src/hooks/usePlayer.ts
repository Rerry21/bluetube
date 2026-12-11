import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type VideoHTMLAttributes,
} from "react";
import type { SeekMode, StreamSource } from "../api/stream";

export interface PlayerState {
  playing: boolean;
  waiting: boolean;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  fullscreen: boolean;
  error: string | null;
}

export interface PlayerActions {
  togglePlay: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleFullscreen: () => void;
  setPlaybackRate: (rate: number) => void;
  prepareSwitch: (nextSeekMode: SeekMode) => void;
}

interface UsePlayerOptions {
  getSource: (startSeconds: number) => StreamSource;
  knownDuration?: number;
  containerRef: RefObject<HTMLDivElement | null>;
}

interface UsePlayerResult {
  videoRef: RefObject<HTMLVideoElement | null>;
  source: StreamSource;
  videoProps: VideoHTMLAttributes<HTMLVideoElement>;
  state: PlayerState;
  actions: PlayerActions;
}

const MEDIA_ERROR_MESSAGES: Partial<Record<number, string>> = {
  1: "Playback was stopped.",
  2: "A network error interrupted the video.",
  3: "The video couldn't be decoded.",
  4: "This video couldn't be loaded, or its format isn't supported.",
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function lastBufferedEnd(element: HTMLVideoElement): number {
  const { buffered } = element;
  return buffered.length > 0 ? buffered.end(buffered.length - 1) : 0;
}

export function usePlayer({ getSource, knownDuration, containerRef }: UsePlayerOptions): UsePlayerResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeAfterLoad = useRef(false);
  const pendingSeek = useRef<number | null>(null);

  const [startAt, setStartAt] = useState(0);
  const [elementTime, setElementTime] = useState(0);
  const [elementDuration, setElementDuration] = useState(Number.NaN);
  const [elementBuffered, setElementBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [volume, setVolumeState] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const source = getSource(startAt);
  const offset = source.seekMode === "restart" ? startAt : 0;
  const nativeDuration =
    Number.isFinite(elementDuration) && elementDuration > 0 ? elementDuration : undefined;
  const duration =
    source.seekMode === "native" ? (nativeDuration ?? knownDuration ?? 0) : (knownDuration ?? 0);
  const rawTime = offset + elementTime;
  const currentTime = duration > 0 ? clamp(rawTime, 0, duration) : rawTime;
  const bufferedEnd = offset + elementBuffered;

  useEffect(() => {
    const onChange = () => {
      const element = document.fullscreenElement;
      setFullscreen(element !== null && element === containerRef.current);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [containerRef]);

  const togglePlay = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    if (element.paused || element.ended) {
      element.play().catch(() => undefined);
    } else {
      element.pause();
    }
  }, []);

  const seek = useCallback(
    (seconds: number) => {
      const element = videoRef.current;
      if (!element) {
        return;
      }
      const target = duration > 0 ? clamp(seconds, 0, duration) : Math.max(0, seconds);

      if (source.seekMode === "native") {
        element.currentTime = target;
        setElementTime(target);
        return;
      }

      resumeAfterLoad.current = !element.paused;
      setElementTime(0);
      setElementBuffered(0);
      setStartAt(target);
    },
    [duration, source.seekMode],
  );

  const setVolume = useCallback((value: number) => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    element.volume = clamp(value, 0, 1);
    element.muted = element.volume === 0;
  }, []);

  const toggleMute = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    if (element.muted && element.volume === 0) {
      element.volume = 0.5;
    }
    element.muted = !element.muted;
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      container.requestFullscreen().catch(() => undefined);
    }
  }, [containerRef]);

  const setPlaybackRate = useCallback((rate: number) => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    element.defaultPlaybackRate = rate;
    element.playbackRate = rate;
  }, []);

  const prepareSwitch = useCallback(
    (nextSeekMode: SeekMode) => {
      const element = videoRef.current;
      if (!element) {
        return;
      }
      resumeAfterLoad.current = !element.paused;
      pendingSeek.current = nextSeekMode === "native" ? currentTime : null;
      if (nextSeekMode === "restart") {
        setElementTime(0);
        setElementBuffered(0);
      }
      setStartAt(currentTime);
    },
    [currentTime],
  );

  const videoProps: VideoHTMLAttributes<HTMLVideoElement> = {
    onLoadStart: () => {
      setError(null);
      setWaiting(true);
    },
    onLoadedMetadata: (event) => {
      const element = event.currentTarget;
      setElementDuration(element.duration);
      setWaiting(false);
      element.playbackRate = element.defaultPlaybackRate;
      if (pendingSeek.current !== null) {
        element.currentTime = pendingSeek.current;
        pendingSeek.current = null;
      }
      if (resumeAfterLoad.current) {
        resumeAfterLoad.current = false;
        element.play().catch(() => undefined);
      }
    },
    onDurationChange: (event) => setElementDuration(event.currentTarget.duration),
    onTimeUpdate: (event) => setElementTime(event.currentTarget.currentTime),
    onProgress: (event) => setElementBuffered(lastBufferedEnd(event.currentTarget)),
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onWaiting: () => setWaiting(true),
    onPlaying: () => setWaiting(false),
    onCanPlay: () => setWaiting(false),
    onRateChange: (event) => setPlaybackRateState(event.currentTarget.playbackRate),
    onVolumeChange: (event) => {
      setVolumeState(event.currentTarget.volume);
      setMuted(event.currentTarget.muted);
    },
    onError: (event) => {
      const code = event.currentTarget.error?.code;
      setWaiting(false);
      setPlaying(false);
      setError((code !== undefined ? MEDIA_ERROR_MESSAGES[code] : undefined) ?? "The video couldn't be played.");
    },
  };

  return {
    videoRef,
    source,
    videoProps,
    state: {
      playing,
      waiting,
      currentTime,
      duration,
      bufferedEnd,
      volume,
      muted,
      playbackRate,
      fullscreen,
      error,
    },
    actions: {
      togglePlay,
      seek,
      setVolume,
      toggleMute,
      toggleFullscreen,
      setPlaybackRate,
      prepareSwitch,
    },
  };
}