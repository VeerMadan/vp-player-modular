import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScopedStorage from 'react-native-scoped-storage';
import RNFS from 'react-native-fs';

import { extractMetadata } from '../services/media/artworkExtractor';
import { processMetadataInChunks } from '../services/media/queueService';
import { scanFolderForAudio, scanDeviceStorageForAudio } from '../services/media/fileScanner';
import { cleanTrackFilename } from '../utils/byteParsers';
import { getDownloadsFolderPath } from '../services/media/youtubeDownloader';

const STORAGE_KEYS = {
  playlists: 'vp_player_playlists_v6',
  artworkCache: 'vp_artwork_cache_v6',
};

export type Track = {
  url: string;
  title: string;
  artist: string;
  id: string;
  artwork?: string;
  album?: string;
};

export type Playlist = {
  id: string;
  name: string;
  tracks: Track[];
  cover?: string | null;
  isSystem?: boolean;
};

export const DEFAULT_SYSTEM_PLAYLISTS: Playlist[] = [
  {
    id: 'local_files',
    name: 'Local files',
    tracks: [],
    isSystem: true,
  },
  {
    id: 'vp_downloads',
    name: 'VP Player Downloads',
    tracks: [],
    isSystem: true,
  },
];

type LibraryContextType = {
  playlists: Playlist[];
  activePlaylistId: string | null;
  activePlaylist: Playlist | undefined;
  setActivePlaylistId: (id: string | null) => void;
  artworkCache: Record<string, string>;
  setArtworkCache: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  isScanningStorage: boolean;
  scanEntireStorageForLocalFiles: () => Promise<void>;
  syncDownloadsFolder: () => Promise<void>;
  pickCustomFolderForPlaylist: () => Promise<void>;
  pickPlaylistCover: (playlistId: string) => Promise<void>;
  createPlaylist: (name: string) => string;
  deletePlaylist: (playlistId: string) => Promise<void>;
  removeTrack: (playlistId: string, trackUrl: string) => Promise<void>;
  addTrackToPlaylistById: (playlistId: string, track: Track) => void;
  createPlaylistAndAddTrack: (name: string, track: Track) => void;
  updateArtworkEntry: (url: string, artUri: string) => void;
};

const LibraryContext = createContext<LibraryContextType | null>(null);

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [playlists, setPlaylists] = useState<Playlist[]>(DEFAULT_SYSTEM_PLAYLISTS);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [artworkCache, setArtworkCache] = useState<Record<string, string>>({});
  const [isScanningStorage, setIsScanningStorage] = useState<boolean>(false);
  const [dataLoaded, setDataLoaded] = useState<boolean>(false);

  const activePlaylist = useMemo(
    () => playlists.find(p => p.id === activePlaylistId),
    [playlists, activePlaylistId]
  );

  // 1. Initial Storage Hydration
  useEffect(() => {
    (async () => {
      try {
        const [rawPlaylists, rawArtCache] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.playlists),
          AsyncStorage.getItem(STORAGE_KEYS.artworkCache),
        ]);

        let loadedPlaylists: Playlist[] = DEFAULT_SYSTEM_PLAYLISTS;
        if (rawPlaylists) {
          const parsed = JSON.parse(rawPlaylists);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const hasLocal = parsed.some(p => p.id === 'local_files');
            const hasDownloads = parsed.some(p => p.id === 'vp_downloads');
            const merged = [...parsed];
            if (!hasLocal) merged.unshift(DEFAULT_SYSTEM_PLAYLISTS[0]);
            if (!hasDownloads) merged.splice(1, 0, DEFAULT_SYSTEM_PLAYLISTS[1]);
            loadedPlaylists = merged;
          }
        }
        setPlaylists(loadedPlaylists);

        if (rawArtCache) {
          setArtworkCache(JSON.parse(rawArtCache));
        }
      } catch {}
      finally {
        setDataLoaded(true);
      }
    })();
  }, []);

  // 2. Persistence
  useEffect(() => {
    if (dataLoaded) {
      AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists)).catch(() => {});
    }
  }, [playlists, dataLoaded]);

  useEffect(() => {
    if (dataLoaded) {
      AsyncStorage.setItem(STORAGE_KEYS.artworkCache, JSON.stringify(artworkCache)).catch(() => {});
    }
  }, [artworkCache, dataLoaded]);

  const updateArtworkEntry = useCallback((url: string, artUri: string) => {
    setArtworkCache(prev => ({ ...prev, [url]: artUri }));
  }, []);

  // Resume metadata extraction for any tracks missing cover arts on startup
  useEffect(() => {
    if (dataLoaded && !isScanningStorage) {
      const tracksMissingMeta: { uri: string; name: string }[] = [];
      const existingTracks: Track[] = [];
      const seenUris = new Set<string>();

      playlists.forEach(p => {
        p.tracks?.forEach(t => {
          if (!seenUris.has(t.url)) {
            seenUris.add(t.url);
            existingTracks.push(t);
            // If track doesn't have an artwork and isn't in cache
            if (!t.artwork && !artworkCache[t.url] && (t.url.startsWith('file://') || t.url.startsWith('content://'))) {
              tracksMissingMeta.push({ uri: t.url, name: t.url.split('/').pop() || '' });
            }
          }
        });
      });

      if (tracksMissingMeta.length > 0) {
        processMetadataInChunks(
          tracksMissingMeta,
          existingTracks,
          extractMetadata,
          ({ tracks: batchTracks, artworkEntries }) => {
            if (Object.keys(artworkEntries).length > 0) {
              setArtworkCache(prev => ({ ...prev, ...artworkEntries }));
            }
            const batchMap = new Map(batchTracks.map(t => [t.url, t]));
            setPlaylists(prev =>
              prev.map(p => ({
                ...p,
                tracks: (p.tracks ?? []).map(t => {
                  const updated = batchMap.get(t.url);
                  return updated ? { ...t, ...updated, artwork: updated.artwork || undefined } : t;
                }),
              }))
            );
          },
          2, // Concurrency 2 for background safety
          15, // Batch size 15
          200 // 200ms gap between batches to ensure 120Hz smooth UI!
        ).catch(() => {});
      }
    }
  }, [dataLoaded]);

  // 3. Fast Device Storage Auto-Scanner (Batched & Non-blocking)
  const scanEntireStorageForLocalFiles = useCallback(async () => {
    if (isScanningStorage) return;

    try {
      setIsScanningStorage(true);
      const audioFiles = await scanDeviceStorageForAudio();

      const existingTracks = playlists.find(p => p.id === 'local_files')?.tracks ?? [];
      const existingMap = new Map(existingTracks.map(track => [track.url, track]));

      if (audioFiles.length === 0) {
        setIsScanningStorage(false);
        return;
      }

      // Fast synchronous batch creation
      const quickTracks: Track[] = audioFiles.map(file => {
        const existing = existingMap.get(file.uri);
        const { title, artist } = cleanTrackFilename(file.name);
        return {
          url: file.uri,
          id: file.uri,
          title: existing?.title || title,
          artist: existing?.artist || artist,
          artwork: existing?.artwork || undefined,
          album: existing?.album,
        };
      });

      // Update Local Files playlist in one fast atomic operation
      setPlaylists(prev =>
        prev.map(p => {
          if (p.id !== 'local_files') return p;
          const mergedMap = new Map((p.tracks ?? []).map(track => [track.url, track]));
          quickTracks.forEach(track => {
            const existing = mergedMap.get(track.url);
            mergedMap.set(track.url, { ...existing, ...track });
          });
          return {
            ...p,
            tracks: Array.from(mergedMap.values()) as Track[],
          };
        })
      );

      // Background metadata worker in 25-track debounced batches
      processMetadataInChunks(
        audioFiles,
        existingTracks,
        extractMetadata,
        ({ tracks: batchTracks, artworkEntries }) => {
          if (Object.keys(artworkEntries).length > 0) {
            setArtworkCache(prev => ({ ...prev, ...artworkEntries }));
          }
          const batchMap = new Map(batchTracks.map(t => [t.url, t]));
          setPlaylists(prev =>
            prev.map(p => {
              if (p.id !== 'local_files') return p;
              return {
                ...p,
                tracks: (p.tracks ?? []).map(t => {
                  const updated = batchMap.get(t.url);
                  return updated ? { ...t, ...updated, artwork: updated.artwork || undefined } : t;
                }),
              };
            })
          );
        },
        6,
        25,
        15
      ).catch(err => console.warn('Background scan error:', err));
    } catch (err) {
      console.warn('Storage scan failed:', err);
    } finally {
      setIsScanningStorage(false);
    }
  }, [isScanningStorage, playlists]);

  // 4. Auto-Sync "VP Player Downloads" Directory
  const syncDownloadsFolder = useCallback(async () => {
    try {
      const downloadsDir = await getDownloadsFolderPath();
      if (!(await RNFS.exists(downloadsDir))) return;

      const files = await RNFS.readDir(downloadsDir);
      const audioFiles = files
        .filter(f => f.isFile() && ['.mp3', '.opus', '.m4a', '.flac', '.wav', '.aac', '.ogg'].some(ext => f.name.toLowerCase().endsWith(ext)))
        .map(f => ({ uri: `file://${f.path}`, name: f.name }));

      if (audioFiles.length === 0) return;

      const existingTracks = playlists.find(p => p.id === 'vp_downloads')?.tracks ?? [];
      const existingMap = new Map(existingTracks.map(track => [track.url, track]));

      const quickTracks: Track[] = audioFiles.map(file => {
        const existing = existingMap.get(file.uri);
        const { title, artist } = cleanTrackFilename(file.name);
        return {
          url: file.uri,
          id: file.uri,
          title: existing?.title || title,
          artist: existing?.artist || artist,
          artwork: existing?.artwork || undefined,
        };
      });

      setPlaylists(prev =>
        prev.map(p => {
          if (p.id !== 'vp_downloads') return p;
          const mergedMap = new Map((p.tracks ?? []).map(track => [track.url, track]));
          quickTracks.forEach(track => {
            const existing = mergedMap.get(track.url);
            mergedMap.set(track.url, { ...existing, ...track });
          });
          return {
            ...p,
            tracks: Array.from(mergedMap.values()) as Track[],
          };
        })
      );
    } catch (err) {
      console.warn('Downloads sync error:', err);
    }
  }, [playlists]);

  // 5. ScopedStorage Custom Folder Picker
  const pickCustomFolderForPlaylist = useCallback(async () => {
    if (!activePlaylistId) return;

    try {
      const dir = await ScopedStorage.openDocumentTree(true);
      if (!dir) return;

      setIsScanningStorage(true);
      const audioFiles = await scanFolderForAudio(dir.uri);
      const existingTracks = activePlaylist?.tracks ?? [];
      const existingMap = new Map(existingTracks.map(track => [track.url, track]));

      if (audioFiles.length === 0) {
        setIsScanningStorage(false);
        return;
      }

      const quickTracks: Track[] = audioFiles.map(file => {
        const existing = existingMap.get(file.uri);
        const { title, artist } = cleanTrackFilename(file.name);
        return {
          url: file.uri,
          id: file.uri,
          title: existing?.title || title,
          artist: existing?.artist || artist,
          artwork: existing?.artwork || undefined,
          album: existing?.album,
        };
      });

      setPlaylists(prev =>
        prev.map(p => {
          if (p.id !== activePlaylistId) return p;
          const mergedMap = new Map((p.tracks ?? []).map(track => [track.url, track]));
          quickTracks.forEach(track => {
            const existing = mergedMap.get(track.url);
            mergedMap.set(track.url, { ...existing, ...track });
          });
          return {
            ...p,
            tracks: Array.from(mergedMap.values()) as Track[],
          };
        })
      );

      processMetadataInChunks(
        audioFiles,
        existingTracks,
        extractMetadata,
        ({ tracks: batchTracks, artworkEntries }) => {
          if (Object.keys(artworkEntries).length > 0) {
            setArtworkCache(prev => ({ ...prev, ...artworkEntries }));
          }
          const batchMap = new Map(batchTracks.map(t => [t.url, t]));
          setPlaylists(prev =>
            prev.map(p => {
              if (p.id !== activePlaylistId) return p;
              return {
                ...p,
                tracks: (p.tracks ?? []).map(t => {
                  const updated = batchMap.get(t.url);
                  return updated ? { ...t, ...updated, artwork: updated.artwork || undefined } : t;
                }),
              };
            })
          );
        },
        6,
        25,
        15
      ).catch(err => console.warn('Background scan error:', err));
    } catch (err) {
      console.warn(err);
    } finally {
      setIsScanningStorage(false);
    }
  }, [activePlaylistId, activePlaylist]);

  const pickPlaylistCover = useCallback(async (playlistId: string) => {
    try {
      const result = await ScopedStorage.openDocument(true, 'base64');
      if (!result?.data) return;
      if (result.mime && !result.mime.startsWith('image/')) return;
      const ext = result.mime?.includes('png') ? 'png' : 'jpg';
      const destPath = `${RNFS.DocumentDirectoryPath}/cover_${playlistId}_${Date.now()}.${ext}`;
      await RNFS.writeFile(destPath, result.data, 'base64');
      setPlaylists(prev => prev.map(p => p.id === playlistId ? { ...p, cover: `file://${destPath}` } : p));
    } catch {}
  }, []);

  const createPlaylist = useCallback((name: string): string => {
    if (!name.trim()) return '';
    const newId = Date.now().toString();
    setPlaylists(prev => [
      ...prev,
      { id: newId, name: name.trim(), tracks: [] },
    ]);
    return newId;
  }, []);

  const deletePlaylist = useCallback(async (playlistId: string) => {
    setPlaylists(prev => {
      if (playlistId === 'local_files' || playlistId === 'vp_downloads') {
        return prev.map(p => p.id === playlistId ? { ...p, tracks: [] } : p);
      }
      return prev.filter(p => p.id !== playlistId);
    });

    if (activePlaylistId === playlistId) {
      setActivePlaylistId(null);
    }
  }, [activePlaylistId]);

  const removeTrack = useCallback(async (playlistId: string, trackUrl: string) => {
    setPlaylists(prev =>
      prev.map(p => (p.id === playlistId ? { ...p, tracks: p.tracks.filter(t => t.url !== trackUrl) } : p))
    );
  }, []);

  const addTrackToPlaylistById = useCallback((playlistId: string, track: Track) => {
    setPlaylists(prev =>
      prev.map(p => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some(t => t.url === track.url)) return p;
        return { ...p, tracks: [...p.tracks, track] };
      })
    );
  }, []);

  const createPlaylistAndAddTrack = useCallback((name: string, track: Track) => {
    const newId = Date.now().toString();
    setPlaylists(prev => [
      ...prev,
      { id: newId, name, tracks: [track] },
    ]);
  }, []);

  return (
    <LibraryContext.Provider
      value={{
        playlists,
        activePlaylistId,
        activePlaylist,
        setActivePlaylistId,
        artworkCache,
        setArtworkCache,
        isScanningStorage,
        scanEntireStorageForLocalFiles,
        syncDownloadsFolder,
        pickCustomFolderForPlaylist,
        pickPlaylistCover,
        createPlaylist,
        deletePlaylist,
        removeTrack,
        addTrackToPlaylistById,
        createPlaylistAndAddTrack,
        updateArtworkEntry,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
};

export const useLibrary = (): LibraryContextType => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};
