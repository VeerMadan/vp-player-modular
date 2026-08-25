import { cleanTrackFilename } from '../../utils/byteParsers';

type AudioFile = {
  uri: string;
  name: string;
};

export type TrackLike = {
  url: string;
  id: string;
  title: string;
  artist: string;
  artwork?: string | null;
  album?: string;
};

type MetadataResult = {
  coverUri: string | null;
  title?: string;
  artist?: string;
  album?: string;
};

export const buildFallbackTrack = (file: AudioFile, existing?: TrackLike): TrackLike => {
  const { title, artist } = cleanTrackFilename(file.name);

  return {
    url: file.uri,
    id: file.uri,
    title: existing?.title || title,
    artist: existing?.artist || artist,
    artwork: existing?.artwork || undefined,
    album: existing?.album,
  };
};

const extractedRegistry = new Set<string>();
let backgroundQueue: AudioFile[] = [];
let isWorkerRunning = false;

export const prioritizeExtraction = (uri: string) => {
  const index = backgroundQueue.findIndex(f => f.uri === uri);
  if (index > 0) {
    const [target] = backgroundQueue.splice(index, 1);
    backgroundQueue.unshift(target);
  }
};

export const markAsExtracted = (uri: string) => {
  extractedRegistry.add(uri);
};

export async function processMetadataInChunks(
  files: AudioFile[],
  existingTracks: TrackLike[],
  extractMetadataFn: (uri: string, fileName?: string) => Promise<MetadataResult>,
  onBatchProgress: (payload: { tracks: TrackLike[]; artworkEntries: Record<string, string> }) => void,
  concurrency: number = 6,
  batchSize: number = 25,
  gapMs: number = 20
): Promise<TrackLike[]> {
  const existingMap = new Map(existingTracks.map(track => [track.url, track]));
  const resolved: TrackLike[] = [];

  backgroundQueue = [...files];

  if (isWorkerRunning) return resolved;
  isWorkerRunning = true;

  try {
    let pendingTracks: TrackLike[] = [];
    let pendingArt: Record<string, string> = {};

    while (backgroundQueue.length > 0) {
      const chunk = backgroundQueue.splice(0, concurrency);

      const chunkResults = await Promise.all(
        chunk.map(async file => {
          if (extractedRegistry.has(file.uri)) {
            const existing = existingMap.get(file.uri);
            if (existing && existing.artwork) return null;
          }

          const existing = existingMap.get(file.uri);
          const fallback = buildFallbackTrack(file, existing);
          const meta = await extractMetadataFn(file.uri, file.name);

          extractedRegistry.add(file.uri);

          const track: TrackLike = {
            ...fallback,
            title: meta.title || fallback.title,
            artist: meta.artist || fallback.artist,
            artwork: meta.coverUri || fallback.artwork || undefined,
            album: meta.album || fallback.album,
          };

          return { track, coverUri: meta.coverUri };
        })
      );

      for (const item of chunkResults) {
        if (item) {
          resolved.push(item.track);
          pendingTracks.push(item.track);
          if (item.coverUri) {
            pendingArt[item.track.url] = item.coverUri;
          }
        }
      }

      if (pendingTracks.length >= batchSize || backgroundQueue.length === 0) {
        if (pendingTracks.length > 0) {
          onBatchProgress({
            tracks: [...pendingTracks],
            artworkEntries: { ...pendingArt },
          });
          pendingTracks = [];
          pendingArt = {};
        }
      }

      if (backgroundQueue.length > 0 && gapMs > 0) {
        await new Promise(resolve => setTimeout(resolve, gapMs));
      }
    }
  } finally {
    isWorkerRunning = false;
  }

  return resolved;
}