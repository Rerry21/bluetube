package ytdlp

const sampleInfoJSON = `{
  "id": "dQw4w9WgXcQ",
  "title": "Rick Astley - Never Gonna Give You Up",
  "description": "The official video.",
  "channel": "Rick Astley",
  "channel_url": "https://www.youtube.com/channel/UCuAXFkgsw1L7xaCfnd5JJOw",
  "thumbnail": "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
  "duration": 213,
  "view_count": 1700000000,
  "upload_date": "20091025",
  "live_status": "not_live",
  "language": "en",
  "formats": [
    {"format_id": "sb0", "ext": "mhtml", "protocol": "mhtml", "vcodec": "none", "acodec": "none"},
    {"format_id": "233", "ext": "mp4", "protocol": "m3u8_native", "vcodec": "none", "acodec": "unknown"},
    {"format_id": "249", "ext": "webm", "protocol": "https", "vcodec": "none", "acodec": "opus", "abr": 50.2, "asr": 48000, "tbr": 50.2, "filesize": 1300000, "language_preference": -1, "url": "https://rr.example/249"},
    {"format_id": "140", "ext": "m4a", "protocol": "https", "vcodec": "none", "acodec": "mp4a.40.2", "abr": 129.5, "asr": 44100, "tbr": 129.5, "filesize": 3400000, "language_preference": -1, "url": "https://rr.example/140"},
    {"format_id": "251", "ext": "webm", "protocol": "https", "vcodec": "none", "acodec": "opus", "abr": 135.1, "asr": 48000, "tbr": 135.1, "filesize": 3500000, "language_preference": -1, "url": "https://rr.example/251"},
    {"format_id": "18", "ext": "mp4", "protocol": "https", "vcodec": "avc1.42001E", "acodec": "mp4a.40.2", "width": 640, "height": 360, "fps": 25, "tbr": 503.5, "filesize_approx": 13400000, "url": "https://rr.example/18"},
    {"format_id": "134", "ext": "mp4", "protocol": "https", "vcodec": "avc1.4d401e", "acodec": "none", "width": 640, "height": 360, "fps": 25, "tbr": 300, "filesize": 8000000, "url": "https://rr.example/134"},
    {"format_id": "136", "ext": "mp4", "protocol": "https", "vcodec": "avc1.64001f", "acodec": "none", "width": 1280, "height": 720, "fps": 25, "tbr": 1200, "filesize": 30000000, "url": "https://rr.example/136"},
    {"format_id": "247", "ext": "webm", "protocol": "https", "vcodec": "vp9", "acodec": "none", "width": 1280, "height": 720, "fps": 25, "tbr": 900, "filesize": 24000000, "url": "https://rr.example/247"},
    {"format_id": "137", "ext": "mp4", "protocol": "https", "vcodec": "avc1.640028", "acodec": "none", "width": 1920, "height": 1080, "fps": 25, "tbr": 2500, "filesize": 64000000, "url": "https://rr.example/137"},
    {"format_id": "399", "ext": "mp4", "protocol": "https", "vcodec": "av01.0.08M.08", "acodec": "none", "width": 1920, "height": 1080, "fps": 25, "tbr": 1800, "filesize": 46000000, "url": "https://rr.example/399"},
    {"format_id": "313", "ext": "webm", "protocol": "https", "vcodec": "vp9", "acodec": "none", "width": 3840, "height": 2160, "fps": 25, "tbr": 14000, "filesize_approx": 370000000, "url": "https://rr.example/313"}
  ],
  "subtitles": {
    "es": [{"ext": "json3", "url": "https://sub.example/es.json3", "name": "Spanish"}, {"ext": "vtt", "url": "https://sub.example/es.vtt", "name": "Spanish"}],
    "en": [{"ext": "vtt", "url": "https://sub.example/en.vtt", "name": "English"}],
    "live_chat": [{"ext": "json", "url": "https://sub.example/chat"}]
  },
  "automatic_captions": {
    "en-orig": [{"ext": "vtt", "url": "https://sub.example/auto-en-orig.vtt", "name": "English (Original)"}],
    "en": [{"ext": "vtt", "url": "https://sub.example/auto-en.vtt", "name": "English"}],
    "fr": [{"ext": "vtt", "url": "https://sub.example/auto-fr.vtt", "name": "French"}],
    "de": [{"ext": "vtt", "url": "https://sub.example/auto-de.vtt", "name": "German"}]
  }
}`
