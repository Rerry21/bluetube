export interface VideoSummary {
    id: string;
    title: string;
    url: string;
    thumbnail: string;
    channel: string;
    channelUrl?: string;
    durationSeconds?: number;
    viewCount?: number;
    uploadDate?: string;
}

export interface SearchResponce {
    query: string;
    results: VideoSummary[];
}

export interface ApiErrorBody {
    error: {
        code: string;
        message: string;
    };
}