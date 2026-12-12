import { useEffect, useRef } from "react";

export type ShortcutAction =
  | "togglePlay"
  | "seekBack"
  | "seekForward"
  | "seekBackLong"
  | "seekForwardLong"
  | "volumeUp"
  | "volumeDown"
  | "toggleMute"
  | "toggleFullscreen"
  | "toggleSubtitles";

const KEY_MAP: Partial<Record<string, ShortcutAction>> = {
  " ": "togglePlay",
  k: "togglePlay",
  ArrowLeft: "seekBack",
  ArrowRight: "seekForward",
  j: "seekBackLong",
  l: "seekForwardLong",
  ArrowUp: "volumeUp",
  ArrowDown: "volumeDown",
  m: "toggleMute",
  f: "toggleFullscreen",
  c: "toggleSubtitles",
};

interface UsePlayerShortcutsOptions {
  handlers: Record<ShortcutAction, () => void>;
  onSeekFraction: (fraction: number) => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

export function usePlayerShortcuts(options: UsePlayerShortcutsOptions): void {
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (isTypingTarget(event.target)) {
        return;
      }

      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

      if (key === " " && event.target instanceof HTMLButtonElement) {
        return;
      }

      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        optionsRef.current.onSeekFraction(Number(key) / 10);
        return;
      }

      const action = KEY_MAP[key];
      if (!action) {
        return;
      }
      event.preventDefault();
      optionsRef.current.handlers[action]();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}