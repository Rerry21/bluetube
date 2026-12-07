import type { VideoSummary } from "../types/api";

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const MOCK_VIDEOS: VideoSummary[] = [
  {
    id: "dQw4w9WgXcQ",
    title: "Rick Astley - Never Gonna Give You Up (Official Music Video)",
    url: watch("dQw4w9WgXcQ"),
    thumbnail: thumb("dQw4w9WgXcQ"),
    channel: "Rick Astley",
    durationSeconds: 213,
    viewCount: 1_700_000_000,
    uploadDate: "2009-10-25",
  },
  {
    id: "jNQXAC9IVRw",
    title: "Me at the zoo",
    url: watch("jNQXAC9IVRw"),
    thumbnail: thumb("jNQXAC9IVRw"),
    channel: "jawed",
    durationSeconds: 19,
    viewCount: 380_000_000,
    uploadDate: "2005-04-24",
  },
  {
    id: "9bZkp7q19f0",
    title: "PSY - GANGNAM STYLE (강남스타일) M/V",
    url: watch("9bZkp7q19f0"),
    thumbnail: thumb("9bZkp7q19f0"),
    channel: "officialpsy",
    durationSeconds: 253,
    viewCount: 5_500_000_000,
  },
  {
    id: "kJQP7kiw5Fk",
    title: "Luis Fonsi - Despacito ft. Daddy Yankee",
    url: watch("kJQP7kiw5Fk"),
    thumbnail: thumb("kJQP7kiw5Fk"),
    channel: "Luis Fonsi",
    durationSeconds: 282,
    uploadDate: "2017-01-12",
  },
  {
    id: "YQHsXMglC9A",
    title: "Adele - Hello",
    url: watch("YQHsXMglC9A"),
    thumbnail: "",
    channel: "Adele",
    durationSeconds: 367,
    viewCount: 3_300_000_000,
    uploadDate: "2015-10-22",
  },
];