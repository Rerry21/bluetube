export type ApiFeature = "search" | "video" | "stream" | "downloads";

export const USE_MOCKS: boolean = import.meta.env.VITE_USE_MOCKS === "true";

const LIVE_FEATURES: ReadonlySet<string> = new Set(
  (import.meta.env.VITE_LIVE ?? "")
    .split(",")
    .map((feature) => feature.trim())
    .filter((feature) => feature !== ""),
);

export function isMocked(feature: ApiFeature): boolean {
  return USE_MOCKS && !LIVE_FEATURES.has(feature);
}