import { useCallback, useRef, useState } from 'react';
import RNFS from 'react-native-fs';

export type ArtworkCache = Record<string, string>;

/**
 * Holds the trackUrl -> coverUri map that ArtworkImage/TrackRow/MiniPlayer read
 * from via getArtworkUri(track, artworkCache). This is the piece that was
 * missing — artworkExtractor/fileScanner/queueService all produce correct
 * results, but nothing was holding onto them for the UI to consume.
 *
 * Wire this in wherever tracks get scanned/played (likely usePlaylists.ts):
 *
 *   const { artworkCache, mergeArtworkBatch, setArtwork } = useArtworkCache();
 *
 *   // after scanFolderForAudio + before/while processMetadataInChunks runs:
 *   await processMetadataInChunks(files, existingTracks, extractMetadata, (payload) => {
 *     setArtwork(payload.track.url, payload.track.artwork);
 *     // ...also update playlist track title/artist/artwork in your playlists state
 *   });
 *
 *   // wherever you render a list / mini player / full screen player:
 *   const art = getArtworkUri(track, artworkCache);
 */
export function useArtworkCache() {
  const [artworkCache, setArtworkCacheState] = useState<ArtworkCache>({});
  // Mirrored in a ref so rapid, overlapping chunk updates (several tracks
  // resolving close together) never clobber each other via a stale closure
  // captured by an earlier setState call.
  const cacheRef = useRef<ArtworkCache>({});

  const setArtwork = useCallback((url?: string | null, coverUri?: string | null) => {
    if (!url || !coverUri) return;
    if (cacheRef.current[url] === coverUri) return;
    cacheRef.current = { ...cacheRef.current, [url]: coverUri };
    setArtworkCacheState(cacheRef.current);
  }, []);

  const mergeArtworkBatch = useCallback((entries: { url: string; coverUri?: string | null }[]) => {
    let changed = false;
    const next = { ...cacheRef.current };
    for (const entry of entries) {
      if (entry.url && entry.coverUri && next[entry.url] !== entry.coverUri) {
        next[entry.url] = entry.coverUri;
        changed = true;
      }
    }
    if (changed) {
      cacheRef.current = next;
      setArtworkCacheState(next);
    }
  }, []);

  const hasArtwork = useCallback((url: string) => Boolean(cacheRef.current[url]), []);
  const getArtwork = useCallback((url: string) => cacheRef.current[url] || null, []);

  // Matches the cache-clear/cache-size behavior the Settings sheet expects —
  // deletes only files this app wrote (art_/cover_ prefix), never user files.
  const clearArtworkCache = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.CachesDirectoryPath);
      for (const f of files) {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) {
          await RNFS.unlink(f.path).catch(() => {});
        }
      }
    } catch {
      // best-effort — still clear the in-memory cache below even if disk cleanup fails
    }
    cacheRef.current = {};
    setArtworkCacheState({});
  }, []);

  const calculateCacheSizeMB = useCallback(async (): Promise<string> => {
    try {
      const files = await RNFS.readDir(RNFS.CachesDirectoryPath);
      let totalBytes = 0;
      files.forEach(f => {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) totalBytes += Number(f.size);
      });
      return (totalBytes / (1024 * 1024)).toFixed(2);
    } catch {
      return '0.00';
    }
  }, []);

  return {
    artworkCache,
    setArtwork,
    mergeArtworkBatch,
    hasArtwork,
    getArtwork,
    clearArtworkCache,
    calculateCacheSizeMB,
  };
}