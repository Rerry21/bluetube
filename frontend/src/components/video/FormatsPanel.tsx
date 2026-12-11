import { useState } from "react";
import type { PlaybackOption, SubtitleTrack, VideoDetails } from "../../types/api";
import { DownloadPanel } from "../downloads/DownloadPanel";
import { FormatTable } from "./FormatTable";
import styles from "./FormatsPanel.module.css";

type Tab = "quality" | "download" | "subtitles" | "formats";

interface TabInfo {
  id: Tab;
  label: string;
  count: (video: VideoDetails) => number;
}

const TABS: readonly TabInfo[] = [
  { id: "quality", label: "Quality", count: (video) => video.playback.length },
  { id: "download", label: "Download", count: (video) => video.downloads.length },
  { id: "subtitles", label: "Subtitles", count: (video) => video.subtitles.length },
  { id: "formats", label: "All formats", count: (video) => video.formats.length },
];

interface FormatsPanelProps {
  video: VideoDetails;
}

export function FormatsPanel({ video }: FormatsPanelProps) {
  const [tab, setTab] = useState<Tab>("quality");

  return (
    <section className={styles.panel}>
      <div className={styles.tabs} role="tablist">
        {TABS.map((info) => (
          <button
            key={info.id}
            type="button"
            role="tab"
            aria-selected={tab === info.id}
            className={tab === info.id ? `${styles.tab} ${styles.activeTab}` : styles.tab}
            onClick={() => setTab(info.id)}
          >
            {info.label}
            <span className={styles.count}>{info.count(video)}</span>
          </button>
        ))}
      </div>
      <div className={styles.body} role="tabpanel">
        {renderTab(tab, video)}
      </div>
    </section>
  );
}

function renderTab(tab: Tab, video: VideoDetails) {
  switch (tab) {
    case "quality":
      return <QualityList options={video.playback} formatCount={video.formats.length} />;
    case "download":
      return <DownloadPanel video={video} />;
    case "subtitles":
      return <SubtitleList tracks={video.subtitles} />;
    case "formats":
      return <FormatTable formats={video.formats} />;
    default: {
      const unhandled: never = tab;
      return unhandled;
    }
  }
}

function QualityList({ options, formatCount }: { options: PlaybackOption[]; formatCount: number }) {
  if (options.length === 0) {
    return <p className={styles.empty}>No playable quality was found for this video.</p>;
  }

  return (
    <>
      <p className={styles.note}>
        {options.length} qualities built from {formatCount} formats yt-dlp reported.
      </p>
      <ul className={styles.list}>
        {options.map((option) => (
          <li key={option.id} className={styles.row}>
            <span className={styles.rowLabel}>
              {option.label}
              {option.fps && option.fps > 30 ? option.fps : ""}
            </span>
            <span className={styles.rowMeta}>{option.container.toUpperCase()}</span>
            <span
              className={`${styles.badge} ${option.mode === "direct" ? styles.badgeDirect : styles.badgeRemux}`}
              title={
                option.mode === "direct"
                  ? "One stream with video and audio, played as-is"
                  : "Separate video and audio, joined by FFmpeg"
              }
            >
              {option.mode === "direct" ? "Direct" : "Remux"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function SubtitleList({ tracks }: { tracks: SubtitleTrack[] }) {
  if (tracks.length === 0) {
    return <p className={styles.empty}>No subtitles are available for this video.</p>;
  }

  return (
    <ul className={styles.list}>
      {tracks.map((track) => (
        <li key={track.id} className={styles.row}>
          <span className={styles.rowLabel}>{track.label}</span>
          <span className={styles.rowMeta}>{track.language}</span>
          {track.automatic && <span className={`${styles.badge} ${styles.badgeAuto}`}>Auto</span>}
        </li>
      ))}
    </ul>
  );
}