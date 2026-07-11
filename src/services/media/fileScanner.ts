import * as ScopedStorage from 'react-native-scoped-storage';

export type ScannedTrack = {
  uri: string;
  name: string;
};

export const AUDIO_EXTS = ['.mp3', '.opus', '.ogg', '.m4a', '.flac', '.wav', '.aac', '.wma'];

export async function scanFolderForAudio(uri: string, depth = 0): Promise<ScannedTrack[]> {
  if (depth > 6) return [];

  let entries: any[] = [];

  try {
    entries = await ScopedStorage.listFiles(uri);
  } catch {
    return [];
  }

  let results: ScannedTrack[] = [];

  for (const entry of entries) {
    if (entry.type === 'directory') {
      const nested = await scanFolderForAudio(entry.uri, depth + 1);
      results = results.concat(nested);
    } else {
      const lower = (entry.name || '').toLowerCase();
      if (AUDIO_EXTS.some(ext => lower.endsWith(ext))) {
        results.push({ uri: entry.uri, name: entry.name });
      }
    }
  }

  return results;
}