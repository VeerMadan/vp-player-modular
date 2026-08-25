import { PermissionsAndroid, Platform } from 'react-native';
import * as ScopedStorage from 'react-native-scoped-storage';
import RNFS from 'react-native-fs';

export type ScannedTrack = {
  uri: string;
  name: string;
};

export const AUDIO_EXTS = ['.mp3', '.opus', '.ogg', '.m4a', '.flac', '.wav', '.aac', '.wma', '.alac', '.aiff'];

// Request Android runtime permissions for Audio, Storage & Notifications
export async function requestStorageAndNotificationPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(Platform.Version as string, 10) || 30;

    if (apiLevel >= 33) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO,
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      ]);
      return results[PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
    } else {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
      ]);
      return results[PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE] === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (e) {
    console.warn('Permission request error:', e);
    return false;
  }
}

// Recursively scan raw filesystem directory (ignores system folders like /Android, /.trash)
async function scanDirectoryRecursive(dirPath: string, depth = 0, maxDepth = 4): Promise<ScannedTrack[]> {
  if (depth > maxDepth) return [];

  const baseName = dirPath.split('/').pop() || '';
  // Skip hidden folders and heavy Android system directories
  if (baseName.startsWith('.') || baseName === 'Android' || baseName === 'node_modules') {
    return [];
  }

  let items: RNFS.ReadDirItem[] = [];
  try {
    items = await RNFS.readDir(dirPath);
  } catch {
    return [];
  }

  const results: ScannedTrack[] = [];
  const dirPromises: Promise<ScannedTrack[]>[] = [];

  for (const item of items) {
    if (item.isDirectory()) {
      dirPromises.push(scanDirectoryRecursive(item.path, depth + 1, maxDepth));
    } else if (item.isFile()) {
      const lower = item.name.toLowerCase();
      if (AUDIO_EXTS.some(ext => lower.endsWith(ext))) {
        results.push({
          uri: `file://${item.path}`,
          name: item.name,
        });
      }
    }
  }

  if (dirPromises.length > 0) {
    const subArrays = await Promise.all(dirPromises);
    for (const sub of subArrays) {
      results.push(...sub);
    }
  }

  return results;
}

// Auto-scan entire device storage for offline audio files
export async function scanDeviceStorageForAudio(): Promise<ScannedTrack[]> {
  await requestStorageAndNotificationPermissions();

  const foundTracks: ScannedTrack[] = [];
  const seenUris = new Set<string>();

  const extStorage = RNFS.ExternalStorageDirectoryPath || '/storage/emulated/0';

  // High-priority audio folders on Android
  const commonFolders = [
    `${extStorage}/Music`,
    `${extStorage}/Download`,
    `${extStorage}/Downloads`,
    `${extStorage}/Audio`,
    `${extStorage}/Recordings`,
    `${extStorage}/Telegram`,
    `${extStorage}/Snaptube/download/Audio`,
    `${extStorage}/Vidmate/download`,
    `${extStorage}/WhatsApp/Media/WhatsApp Audio`,
  ];

  // 1. Scan high-priority audio folders directly
  for (const folder of commonFolders) {
    try {
      if (await RNFS.exists(folder)) {
        const tracks = await scanDirectoryRecursive(folder, 0, 3);
        for (const t of tracks) {
          if (!seenUris.has(t.uri)) {
            seenUris.add(t.uri);
            foundTracks.push(t);
          }
        }
      }
    } catch {}
  }

  // 2. Scan entire external storage root for remaining loose or folder tracks
  try {
    const rootTracks = await scanDirectoryRecursive(extStorage, 0, 3);
    for (const t of rootTracks) {
      if (!seenUris.has(t.uri)) {
        seenUris.add(t.uri);
        foundTracks.push(t);
      }
    }
  } catch {}

  return foundTracks;
}

// Scoped Storage folder scan (for custom user-picked directories via SAF)
export async function scanFolderForAudio(uri: string, depth = 0): Promise<ScannedTrack[]> {
  if (depth > 6) return [];

  let entries: any[] = [];
  try {
    entries = await ScopedStorage.listFiles(uri);
  } catch {
    return [];
  }

  if (!entries || !Array.isArray(entries)) return [];

  const results: ScannedTrack[] = [];
  const dirPromises: Promise<ScannedTrack[]>[] = [];

  for (const entry of entries) {
    if (entry.type === 'directory' || entry.isDirectory) {
      dirPromises.push(scanFolderForAudio(entry.uri, depth + 1));
    } else {
      const lower = (entry.name || '').toLowerCase();
      if (AUDIO_EXTS.some(ext => lower.endsWith(ext))) {
        results.push({ uri: entry.uri, name: entry.name || 'Unknown Track' });
      }
    }
  }

  if (dirPromises.length > 0) {
    const nestedArrays = await Promise.all(dirPromises);
    for (const nested of nestedArrays) {
      results.push(...nested);
    }
  }

  return results;
}
