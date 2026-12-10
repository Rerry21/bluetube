const compactNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const TIME_UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365],
  ["month", 30],
  ["week", 7],
  ["day", 1],
];

const BYTE_UNITS = ["B", "KB", "MB", "GB"] as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export function formatDuration(totalSeconds?: number): string | undefined {
  if (totalSeconds === undefined || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return undefined;
  }
  const seconds = Math.floor(totalSeconds);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatViews(count?: number): string | undefined {
  if (count === undefined || !Number.isFinite(count) || count < 0) {
    return undefined;
  }
  return `${compactNumber.format(count)} ${count === 1 ? "view" : "views"}`;
}

export function formatUploadDate(isoDate?: string): string | undefined {
  if (!isoDate || !ISO_DATE.test(isoDate)) {
    return undefined;
  }
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }
  const days = Math.floor((Date.now() - date.getTime()) / MS_PER_DAY);
  if (days < 1) {
    return relativeTime.format(0, "day");
  }
  for (const [unit, size] of TIME_UNITS) {
    if (days >= size) {
      return relativeTime.format(-Math.floor(days / size), unit);
    }
  }
  return undefined;
}

export function formatBytes(bytes?: number): string | undefined {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return undefined;
  }
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 10 || unit === 0 ? Math.round(value).toString() : value.toFixed(1);
  return `${rounded} ${BYTE_UNITS[unit]}`;
}