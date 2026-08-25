export const normalizeArtworkUri = (uri?: string | null): string | null => {
  if (!uri || typeof uri !== 'string') return null;

  const trimmed = uri.trim();
  if (!trimmed) return null;

  // React Native requires a valid protocol for local files
  if (trimmed.startsWith('file://') || trimmed.startsWith('content://') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }

  return trimmed;
};

export const getArtworkUri = (track: any, artworkCache: Record<string, string>): string | null => {
  if (!track || !track.url) return null;

  // 1. Primary Priority: In-Memory / Extracted Cache
  const fromCache = normalizeArtworkUri(artworkCache[track.url]);
  if (fromCache) return fromCache;

  // 2. Secondary Priority: Embedded Track artwork string
  if (track.artwork && typeof track.artwork === 'string') {
    const fromTrack = normalizeArtworkUri(track.artwork);
    if (fromTrack) return fromTrack;
  }

  return null;
};