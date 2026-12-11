import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PlaybackOption, SubtitleTrack } from "../../types/api";
import { Icon } from "../common/Icon";
import styles from "./SettingsMenu.module.css";

type Page = "main" | "quality" | "speed" | "subtitles";

export const PLAYBACK_SPEEDS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.25, 1.75, 2];

interface SettingsMenuProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    qualities: PlaybackOption[];
    quality: PlaybackOption;
    onQualityChange: (option: PlaybackOption) => void;
    speed: number;
    onSpeedChange: (speed: number) => void;
    subtitles: SubtitleTrack[];
    subtitle: SubtitleTrack | null;
    onSubtitleChange: (track: SubtitleTrack | null) => void;
}

export const speedLabel = (speed: number) => (speed === 1 ? "Normal" : `${speed}x`);

export const qualityLabel = (option: PlaybackOption) => 
    option.fps && option.fps > 30 ? `${option.label}${option.fps}` : option.label;

export function SettingsMenu({
    open,
    onOpenChange,
    qualities,
    quality,
    onQualityChange,
    speed,
    onSpeedChange,
    subtitles,
    subtitle,
    onSubtitleChange,
}: SettingsMenuProps) {
    const [page, setPage] = useState<Page>("main");
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }
        const onPointerDown = (event: PointerEvent) => {
            const root = rootRef.current;
            if (root && event.target instanceof Node && !root.contains(event.target)) {
                onOpenChange(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onOpenChange(false);
            }
        };
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open, onOpenChange]);

    function toggle() {
        setPage("main");
        onOpenChange(!open);
    }

  function renderPage() {
    switch (page) {
      case "main":
        return (
          <ul className={styles.list}>
            <MenuRow
              label="Quality"
              value={qualityLabel(quality)}
              onClick={() => setPage("quality")}
            />
            <MenuRow label="Speed" value={speedLabel(speed)} onClick={() => setPage("speed")} />
            <MenuRow
              label="Subtitles"
              value={subtitles.length === 0 ? "Unavailable" : (subtitle?.label ?? "Off")}
              disabled={subtitles.length === 0}
              onClick={() => setPage("subtitles")}
            />
          </ul>
        );

      case "quality":
        return (
          <SubPage title="Quality" onBack={() => setPage("main")}>
            <ChoiceList
              items={qualities}
              selected={quality}
              getKey={(option) => option.id}
              getLabel={qualityLabel}
              getHint={(option) => (option.mode === "direct" ? "Direct" : undefined)}
              onSelect={(option) => {
                onQualityChange(option);
                onOpenChange(false);
              }}
            />
          </SubPage>
        );

      case "speed":
        return (
          <SubPage title="Speed" onBack={() => setPage("main")}>
            <ChoiceList
              items={PLAYBACK_SPEEDS}
              selected={speed}
              getKey={String}
              getLabel={speedLabel}
              onSelect={(value) => {
                onSpeedChange(value);
                onOpenChange(false);
              }}
            />
          </SubPage>
        );

      case "subtitles":
        return (
          <SubPage title="Subtitles" onBack={() => setPage("main")}>
            <ChoiceList<SubtitleTrack | null>
              items={[null, ...subtitles]}
              selected={subtitle}
              getKey={(track) => track?.id ?? "off"}
              getLabel={(track) => track?.label ?? "Off"}
              onSelect={(track) => {
                onSubtitleChange(track);
                onOpenChange(false);
              }}
            />
          </SubPage>
        );

      default: {
        const unhandled: never = page;
        return unhandled;
      }
    }
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={open ? `${styles.trigger} ${styles.triggerOpen}` : styles.trigger}
        aria-label="Settings"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="settings" />
      </button>
      {open && <div className={styles.panel}>{renderPage()}</div>}
    </div>
  );
}

interface MenuRowProps {
  label: string;
  value: string;
  disabled?: boolean;
  onClick: () => void;
}

function MenuRow({ label, value, disabled = false, onClick }: MenuRowProps) {
  return (
    <li>
      <button type="button" className={styles.row} disabled={disabled} onClick={onClick}>
        <span className={styles.rowLabel}>{label}</span>
        <span className={styles.rowValue}>{value}</span>
        <Icon name="chevronRight" size={20} />
      </button>
    </li>
  );
}

interface SubPageProps {
  title: string;
  onBack: () => void;
  children: ReactNode;
}

function SubPage({ title, onBack, children }: SubPageProps) {
  return (
    <div>
      <button type="button" className={styles.back} onClick={onBack}>
        <Icon name="chevronLeft" size={20} />
        {title}
      </button>
      {children}
    </div>
  );
}

interface ChoiceListProps<T> {
  items: readonly T[];
  selected: T;
  getKey: (item: T) => string;
  getLabel: (item: T) => string;
  getHint?: (item: T) => string | undefined;
  onSelect: (item: T) => void;
}

function ChoiceList<T>({ items, selected, getKey, getLabel, getHint, onSelect }: ChoiceListProps<T>) {
  const selectedKey = getKey(selected);

  return (
    <ul className={styles.list}>
      {items.map((item) => {
        const key = getKey(item);
        const isSelected = key === selectedKey;
        const hint = getHint?.(item);
        return (
          <li key={key}>
            <button
              type="button"
              className={isSelected ? `${styles.row} ${styles.selected}` : styles.row}
              aria-pressed={isSelected}
              onClick={() => onSelect(item)}
            >
              <span className={styles.check}>{isSelected && <Icon name="check" size={18} />}</span>
              <span className={styles.rowLabel}>{getLabel(item)}</span>
              {hint && <span className={styles.hint}>{hint}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}