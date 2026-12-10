import type { FormatKind, MediaFormat } from "../../types/api";
import { formatBytes } from "../../utils/format";
import styles from "./FormatsPanel.module.css";

type SizeInfo = Pick<MediaFormat, "fileSizeBytes" | "fileSizeApproximate">;

interface FormatRow {
  resolution: string;
  fps: string;
  codec: string;
}

const KIND_ORDER: Record<FormatKind, number> = { combined: 0, video: 1, audio: 2 };

const KIND_LABEL: Record<FormatKind, string> = {
  combined: "Video + audio",
  video: "Video only",
  audio: "Audio only",
};

const CODEC_NAMES: Partial<Record<string, string>> = {
  avc1: "H.264",
  vp09: "VP9",
  vp9: "VP9",
  av01: "AV1",
  mp4a: "AAC",
  opus: "Opus",
};

export function sizeLabel({ fileSizeBytes, fileSizeApproximate }: SizeInfo): string {
  const text = formatBytes(fileSizeBytes);
  if (!text) {
    return "—";
  }
  return fileSizeApproximate ? `~${text}` : text;
}

function codecName(codec: string): string {
  const base = codec.split(".")[0].toLowerCase();
  return CODEC_NAMES[base] ?? base;
}

function heightOf(format: MediaFormat): number {
  return format.kind === "audio" ? 0 : format.video.height;
}

function describe(format: MediaFormat): FormatRow {
  switch (format.kind) {
    case "combined":
      return {
        resolution: `${format.video.width}×${format.video.height}`,
        fps: format.video.fps ? String(format.video.fps) : "—",
        codec: `${codecName(format.video.codec)} + ${codecName(format.audio.codec)}`,
      };
    case "video":
      return {
        resolution: `${format.video.width}×${format.video.height}`,
        fps: format.video.fps ? String(format.video.fps) : "—",
        codec: codecName(format.video.codec),
      };
    case "audio":
      return {
        resolution: "—",
        fps: "—",
        codec: format.audio.bitrateKbps
          ? `${codecName(format.audio.codec)} · ${format.audio.bitrateKbps} kbps`
          : codecName(format.audio.codec),
      };
  }
}

interface FormatTableProps {
  formats: MediaFormat[];
}

export function FormatTable({ formats }: FormatTableProps) {
  const sorted = [...formats].sort(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      heightOf(b) - heightOf(a) ||
      (b.bitrateKbps ?? 0) - (a.bitrateKbps ?? 0),
  );

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>ID</th>
            <th>Type</th>
            <th>Resolution</th>
            <th>FPS</th>
            <th>Codec</th>
            <th>Ext</th>
            <th className={styles.right}>Size</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((format) => {
            const row = describe(format);
            return (
              <tr key={format.id}>
                <td className={styles.mono}>{format.id}</td>
                <td>
                  <span className={`${styles.kind} ${styles[format.kind]}`}>
                    {KIND_LABEL[format.kind]}
                  </span>
                </td>
                <td>{row.resolution}</td>
                <td>{row.fps}</td>
                <td>{row.codec}</td>
                <td className={styles.mono}>{format.ext}</td>
                <td className={styles.right}>{sizeLabel(format)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}