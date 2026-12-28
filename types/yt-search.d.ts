declare module "yt-search" {
  interface VideoResult {
    videoId: string;
    title: string;
    author?: { name: string };
    duration?: { timestamp: string };
    thumbnail?: string;
  }

  interface SearchResult {
    videos: VideoResult[];
    hasMoreVideos: () => boolean;
    next: () => Promise<SearchResult>;
    previous: () => Promise<SearchResult>;
    all: () => Promise<VideoResult[]>;
  }

  export default function search(
    query: string,
    callback: (err: Error | null, result: SearchResult) => void
  ): NodeJS.Timeout;
}
