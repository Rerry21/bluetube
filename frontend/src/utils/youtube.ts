const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const MAX_QUERY_LENGTH = 200;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

export type SearchInput =
  | { kind: "empty" }
  | { kind: "query"; query: string }
  | { kind: "video"; videoId: string }
  | { kind: "tooLong" }
  | { kind: "invalidUrl" };

export function isValidVideoId(id: string): boolean {
  return VIDEO_ID_PATTERN.test(id);
}

function hasScheme(text: string): boolean {
  return /^https?:\/\//i.test(text);
}

function looksLikeUrl(text: string): boolean {
  return hasScheme(text) || /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(text);
}

function extractVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) {
    return null;
  }
  if (host.endsWith("youtu.be")) {
    return url.pathname.split("/")[1] || null;
  }
  if (url.pathname === "/watch") {
    return url.searchParams.get("v");
  }
  const match = /^\/(shorts|embed|live|v)\/([^/]+)/.exec(url.pathname);
  return match ? match[2] : null;
}

export function parseSearchInput(raw: string): SearchInput {
  const text = raw.trim();
  if (text === "") {
    return { kind: "empty" };
  }

  if (!looksLikeUrl(text)) {
    return text.length > MAX_QUERY_LENGTH ? { kind: "tooLong" } : { kind: "query", query: text };
  }

  let url: URL;
  try {
    url = new URL(hasScheme(text) ? text : `https://${text}`);
  } catch {
    return { kind: "invalidUrl" };
  }

  const id = extractVideoId(url);
  return id !== null && isValidVideoId(id) ? { kind: "video", videoId: id } : { kind: "invalidUrl" };
}