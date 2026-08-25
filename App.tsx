import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  StyleSheet, Text, View, Dimensions, Modal, Pressable, Animated,
  TextInput, Image, BackHandler, Platform, FlatList, ActivityIndicator,
  StatusBar, Linking, AppState, AppStateStatus,
} from 'react-native';
import * as ScopedStorage from 'react-native-scoped-storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import TrackPlayer, {
  State, usePlaybackState, Capability,
  AppKilledPlaybackBehavior, Event, useTrackPlayerEvents, RepeatMode,
} from 'react-native-track-player';
import LinearGradient from 'react-native-linear-gradient';
import { BlurView } from '@react-native-community/blur';
import {
  Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, ChevronDown,
  Music, Plus, Folder, ArrowLeft, Info,
  MoreVertical, FolderOpen, Sliders, ListMusic, Search,
  RefreshCw, Repeat1, PlaySquare, Download
} from 'lucide-react-native';

import { Buffer } from 'buffer';
if (typeof global.Buffer === 'undefined') { global.Buffer = Buffer; }

// Component Imports
import { QueuePanel } from './src/components/player/QueuePanel';
import { extractMetadata } from './src/services/media/artworkExtractor';
import { processMetadataInChunks, prioritizeExtraction, markAsExtracted } from './src/services/media/queueService';
import { AmbientGlow } from './src/components/common/AmbientGlow';
import { getArtworkUri } from './src/utils/getArtworkUri';
import { MountReveal } from './src/components/common/MountReveal';
import { MiniPlayer } from './src/components/player/MiniPlayer';
import { CustomScrubber } from './src/components/player/CustomScrubber';
import { Tactile3DArtwork } from './src/components/player/TactileArtwork';
import { ContextMenu } from './src/components/sheets/ContextMenu';
import { SongInfoModal } from './src/components/sheets/SongInfoModal';
import { PlaylistPickerModal } from './src/components/sheets/PlaylistPickerModal';
import { QuickPlayPopup } from './src/components/player/QuickPlayPopup';
import { IntroOverlay } from './src/components/intro/IntroOverlay';
import { AddActionModal } from './src/components/sheets/AddActionModal';
import { YouTubeDownloaderModal } from './src/components/sheets/YouTubeDownloaderModal';
import { SettingsSheet } from './src/components/sheets/SettingsSheet';
import { CreditsSheet } from './src/components/sheets/CreditsSheet';
import { ScaleButton } from './src/components/common/ScaleButton';
import { PlaylistCard } from './src/components/library/PlaylistCard';
import { TrackRow } from './src/components/library/TrackRow';
import { AudioVisualizer } from './src/components/player/AudioVisualizer';
import { SearchBar } from './src/components/common/SearchBar';
import { useDebouncedSearch } from './src/hooks/useDebouncedSearch';
import { scanFolderForAudio, scanDeviceStorageForAudio } from './src/services/media/fileScanner';
import { cleanTrackFilename } from './src/utils/byteParsers';
import { getDownloadsFolderPath } from './src/services/media/youtubeDownloader';

const { width, height } = Dimensions.get('window');
const STATUSBAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0;

const STORAGE_KEYS = {
  playlists: 'vp_player_playlists_v6',
  accent: 'vp_player_accent_v6',
  pauseOnInterrupt: 'vp_player_pause_on_interrupt_v6',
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

type MenuData =
  | { type: 'playlist'; playlistId: string; title: string; x: number; y: number }
  | { type: 'track'; playlistId: string; trackUrl: string; title: string; x: number; y: number; track?: Track }
  | null;

const DEFAULT_SYSTEM_PLAYLISTS: Playlist[] = [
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

// Strict Audio URI Validation (Prevents Notification Taps or Internal URLs from triggering audio popups)
const isAudioUri = (url: string | null | undefined): boolean => {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  if (lower.startsWith('trackplayer://') || lower.startsWith('http://') || lower.startsWith('https://')) {
    return false;
  }
  const AUDIO_EXTS = ['.mp3', '.opus', '.ogg', '.m4a', '.flac', '.wav', '.aac', '.wma', '.alac', '.aiff'];
  if (AUDIO_EXTS.some(ext => lower.endsWith(ext) || lower.includes(ext + '?') || lower.includes(ext + '#'))) {
    return true;
  }
  if (lower.startsWith('content://media/external/audio') || lower.startsWith('content://com.android.providers.media.documents/document/audio')) {
    return true;
  }
  if (lower.startsWith('file://') && AUDIO_EXTS.some(ext => lower.includes(ext))) {
    return true;
  }
  return false;
};

export default function App() {
  const [headerAnim] = useState(new Animated.Value(1));
  const [searchAnim] = useState(new Animated.Value(1));
  const [listAnim] = useState(new Animated.Value(1));

  // Modals and Overlays State
  const [showIntro, setShowIntro] = useState(true);
  const [showCredits, setShowCredits] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddAction, setShowAddAction] = useState(false);
  const [showYouTubeDownloader, setShowYouTubeDownloader] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MenuData>(null);
  const [showSongInfo, setShowSongInfo] = useState(false);
  const [selectedSongInfo, setSelectedSongInfo] = useState<Track | null>(null);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [trackForPlaylistPicker, setTrackForPlaylistPicker] = useState<Track | null>(null);
  const [showQuickPlay, setShowQuickPlay] = useState(false);
  const [quickPlayTrack, setQuickPlayTrack] = useState<Track | null>(null);
  const [isStandaloneFloatingMode, setIsStandaloneFloatingMode] = useState(false);

  // App Settings & Preferences
  const [cacheSizeMB, setCacheSizeMB] = useState('0.00');
  const [pauseOnInterrupt, setPauseOnInterrupt] = useState(true);
  const [accentColor, setAccentColor] = useState('#fa243c');
  const [isScanningStorage, setIsScanningStorage] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>(DEFAULT_SYSTEM_PLAYLISTS);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [artworkCache, setArtworkCache] = useState<Record<string, string>>({});
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [globalTrack, setGlobalTrack] = useState<Track | null>(null);
  
  // Playback modes: 0 = Repeat Off, 1 = Repeat All, 2 = Repeat One
  const [repeatModeIndex, setRepeatModeIndex] = useState<number>(0);
  const [isShuffleActive, setIsShuffleActive] = useState(false);
  const [originalOrder, setOriginalOrder] = useState<Track[]>([]);

  // Draggable Queue Panel State
  const [showQueuePanel, setShowQueuePanel] = useState(false);
  const [livePlayerQueue, setLivePlayerQueue] = useState<Track[]>([]);

  // Cold Start Lifecycle Guard for Intro (Never replay on AppState resume)
  const hasColdStartedRef = useRef(false);
  useEffect(() => {
    hasColdStartedRef.current = true;
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && hasColdStartedRef.current) {
        // keep intro hidden when resuming from background
      }
    });
    return () => appStateSub.remove();
  }, []);

  const librarySearch = useDebouncedSearch(250);
  const playlistSearch = useDebouncedSearch(250);

  const playbackState = usePlaybackState();
  const isPlaying = playbackState.state === State.Playing;
  const isAudioLoading = playbackState.state === State.Buffering || playbackState.state === State.Connecting;

  const activePlaylist = useMemo(() => playlists.find(p => p.id === activePlaylistId), [playlists, activePlaylistId]);

  const globalCachedArt = useMemo(() => {
    return globalTrack ? getArtworkUri(globalTrack, artworkCache) : null;
  }, [globalTrack, artworkCache]);

  const filteredPlaylists = useMemo(
    () => playlists.filter(p => (p.name || '').toLowerCase().includes(librarySearch.debounced.toLowerCase())),
    [playlists, librarySearch.debounced]
  );

  const filteredTracks = useMemo(
    () => activePlaylist ? activePlaylist.tracks.filter(t =>
      (t.title || '').toLowerCase().includes(playlistSearch.debounced.toLowerCase()) ||
      (t.artist || '').toLowerCase().includes(playlistSearch.debounced.toLowerCase())
    ) : [],
    [activePlaylist, playlistSearch.debounced]
  );

  // ── TRACK PLAYER SETUP ──
  useEffect(() => {
    const setup = async () => {
      try {
        await TrackPlayer.setupPlayer();
        await TrackPlayer.updateOptions({
          android: {
            alwaysPauseOnInterruption: true,
            appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
          },
          capabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.SkipToPrevious,
            Capability.SeekTo,
            Capability.Stop,
          ],
          compactCapabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.SkipToPrevious,
          ],
        });
        setIsPlayerReady(true);
      } catch {
        setIsPlayerReady(true);
      }
    };
    setup();
  }, []);

  // ── CALL INTERRUPTION & AUDIO FOCUS HANDLER (Event.RemoteDuck) ──
  useTrackPlayerEvents([Event.RemoteDuck], async (event) => {
    if (event.paused) {
      await TrackPlayer.pause();
    } else if (event.permanent) {
      await TrackPlayer.stop();
    } else {
      if (pauseOnInterrupt) {
        await TrackPlayer.play();
      }
    }
  });

  // ── SYNC ACTIVE TRACK AND QUEUE ──
  const extractionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async (event) => {
    if (event.index !== undefined) {
      const track = await TrackPlayer.getTrack(event.index);
      if (!track) return;
      setGlobalTrack(track as Track);

      try {
        const nativeQueue = await TrackPlayer.getQueue();
        setLivePlayerQueue(nativeQueue as Track[]);
      } catch {}

      if (extractionTimeoutRef.current) {
        clearTimeout(extractionTimeoutRef.current);
      }

      extractionTimeoutRef.current = setTimeout(async () => {
        let finalArt = artworkCache[track.url];
        let finalTitle = track.title;
        let finalArtist = track.artist;

        if (track.url && !finalArt) {
          prioritizeExtraction(track.url);
          const meta = await extractMetadata(track.url, track.title);

          if (meta.coverUri) {
            finalArt = meta.coverUri;
            setArtworkCache(prev => ({ ...prev, [track.url]: finalArt! }));
            markAsExtracted(track.url);
          }
          if (meta.title) finalTitle = meta.title;
          if (meta.artist) finalArtist = meta.artist;
        }

        // Pass high-res clean artwork to TrackPlayer notification
        await TrackPlayer.updateMetadataForTrack(event.index!, {
          artwork: finalArt,
          title: finalTitle,
          artist: finalArtist,
        }).catch(() => {});
      }, 150);
    }
  });

  // ── EXTERNAL AUDIO INTENT / LINKING HANDLER (With Strict Audio Check) ──
  const handleExternalAudioUri = useCallback(async (uri: string) => {
    if (!isAudioUri(uri)) return; // Strictly ignore non-audio URLs & notification clicks

    try {
      const fileName = decodeURIComponent(uri.split('/').pop() || 'Unknown');
      const clean = cleanTrackFilename(fileName);
      const meta = await extractMetadata(uri, fileName);

      const track: Track = {
        url: uri,
        id: uri,
        title: meta.title || clean.title,
        artist: meta.artist || clean.artist,
        artwork: meta.coverUri || undefined,
        album: meta.album,
      };

      if (meta.coverUri) {
        setArtworkCache(prev => ({ ...prev, [uri]: meta.coverUri! }));
      }

      setQuickPlayTrack(track);
      setIsStandaloneFloatingMode(true);
      setShowQuickPlay(true);
      setShowIntro(false);

      await TrackPlayer.reset();
      await TrackPlayer.add([track as any]);
      await TrackPlayer.play();
      setGlobalTrack(track);
      setLivePlayerQueue([track]);
    } catch (err) {
      console.warn('Failed to play external audio:', err);
    }
  }, []);

  useEffect(() => {
    Linking.getInitialURL().then(url => {
      if (url && isAudioUri(url)) handleExternalAudioUri(url);
    });
    const sub = Linking.addEventListener('url', event => {
      if (event.url && isAudioUri(event.url)) handleExternalAudioUri(event.url);
    });
    return () => sub.remove();
  }, [handleExternalAudioUri]);

  // ── HARDWARE BACK HANDLER FLOW ──
  useEffect(() => {
    const onBackPress = () => {
      if (showSongInfo) { setShowSongInfo(false); return true; }
      if (showPlaylistPicker) { setShowPlaylistPicker(false); return true; }
      if (showYouTubeDownloader) { setShowYouTubeDownloader(false); return true; }
      if (showAddAction) { setShowAddAction(false); return true; }
      if (showQuickPlay) {
        setShowQuickPlay(false);
        if (isStandaloneFloatingMode) BackHandler.exitApp();
        return true;
      }
      if (activeMenu) { setActiveMenu(null); return true; }
      if (showQueuePanel) { setShowQueuePanel(false); return true; }
      if (showSettings) { setShowSettings(false); return true; }
      if (showCredits) { setShowCredits(false); return true; }
      if (isFullScreen) {
        setIsFullScreen(false);
        setShowQueuePanel(false);
        return true;
      }
      if (activePlaylistId) {
        setActivePlaylistId(null);
        playlistSearch.setQuery('');
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler?.remove?.();
  }, [
    isFullScreen, activePlaylistId, showCredits, showSettings,
    activeMenu, showQueuePanel, showQuickPlay, showSongInfo, showPlaylistPicker,
    showAddAction, showYouTubeDownloader, isStandaloneFloatingMode,
  ]);

  // ── DATA HYDRATION & STORAGE ──
  useEffect(() => {
    (async () => {
      try {
        const [rawPlaylists, rawAccent, rawPause, rawArtCache] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.playlists),
          AsyncStorage.getItem(STORAGE_KEYS.accent),
          AsyncStorage.getItem(STORAGE_KEYS.pauseOnInterrupt),
          AsyncStorage.getItem(STORAGE_KEYS.artworkCache),
        ]);

        let loadedPlaylists: Playlist[] = DEFAULT_SYSTEM_PLAYLISTS;
        if (rawPlaylists) {
          const parsed = JSON.parse(rawPlaylists);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const hasLocal = parsed.some(p => p.id === 'local_files');
            const hasDownloads = parsed.some(p => p.id === 'vp_downloads');
            
            let merged = [...parsed];
            if (!hasLocal) merged.unshift(DEFAULT_SYSTEM_PLAYLISTS[0]);
            if (!hasDownloads) merged.splice(1, 0, DEFAULT_SYSTEM_PLAYLISTS[1]);
            loadedPlaylists = merged;
          }
        }
        setPlaylists(loadedPlaylists);

        if (rawAccent) setAccentColor(rawAccent);
        if (rawPause) setPauseOnInterrupt(rawPause === 'true');
        if (rawArtCache) setArtworkCache(JSON.parse(rawArtCache));
      } catch {}
      finally {
        setDataLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (dataLoaded) {
      AsyncStorage.setItem(STORAGE_KEYS.artworkCache, JSON.stringify(artworkCache)).catch(() => {});
    }
  }, [artworkCache, dataLoaded]);

  useEffect(() => {
    if (dataLoaded) {
      AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists)).catch(() => {});
    }
  }, [playlists, dataLoaded]);

  useEffect(() => {
    if (dataLoaded) {
      AsyncStorage.setItem(STORAGE_KEYS.accent, accentColor).catch(() => {});
    }
  }, [accentColor, dataLoaded]);

  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.pauseOnInterrupt, String(pauseOnInterrupt)).catch(() => {});
    TrackPlayer.updateOptions({
      android: {
        alwaysPauseOnInterruption: pauseOnInterrupt,
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
      },
      capabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious, Capability.SeekTo, Capability.Stop],
      compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious],
    }).catch(() => {});
  }, [pauseOnInterrupt, dataLoaded]);

  const calculateCacheSize = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
      let totalBytes = 0;
      files.forEach(f => {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) totalBytes += Number(f.size);
      });
      setCacheSizeMB((totalBytes / (1024 * 1024)).toFixed(2));
    } catch {}
  }, []);

  const clearArtworkCache = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
      for (const f of files) {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) await RNFS.unlink(f.path).catch(() => {});
      }
      setArtworkCache({});
      calculateCacheSize();
    } catch {}
  }, [calculateCacheSize]);

  useEffect(() => {
    if (showSettings) calculateCacheSize();
  }, [showSettings, calculateCacheSize]);

  // ── ULTRA-FAST AUTO-SCAN STORAGE FOR LOCAL FILES (BATCHED & DEBOUNCED) ──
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

      // Update Local Files playlist ONCE immediately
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

  // ── AUTO-SYNC "VP Player Downloads" DIRECTORY ──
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

  // Sync Downloads on boot
  useEffect(() => {
    if (dataLoaded) {
      syncDownloadsFolder();
    }
  }, [dataLoaded]);

  // Auto-scan Local Files if empty on open
  useEffect(() => {
    if (activePlaylistId === 'local_files') {
      const localP = playlists.find(p => p.id === 'local_files');
      if (localP && localP.tracks.length === 0 && !isScanningStorage) {
        scanEntireStorageForLocalFiles();
      }
    } else if (activePlaylistId === 'vp_downloads') {
      syncDownloadsFolder();
    }
  }, [activePlaylistId]);

  // ── CUSTOM FOLDER SCAN (FOR SCOPED STORAGE / SAF) ──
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

  const createPlaylist = useCallback(() => {
    if (!newPlaylistName.trim()) return;
    setPlaylists(prev => [
      ...prev,
      { id: Date.now().toString(), name: newPlaylistName.trim(), tracks: [] },
    ]);
    setNewPlaylistName('');
    setIsCreatingPlaylist(false);
  }, [newPlaylistName]);

  const deletePlaylist = useCallback(async (playlistId: string) => {
    setPlaylists(prev => {
      if (playlistId === 'local_files' || playlistId === 'vp_downloads') {
        return prev.map(p => p.id === playlistId ? { ...p, tracks: [] } : p);
      }
      return prev.filter(p => p.id !== playlistId);
    });

    if (activePlaylistId === playlistId) {
      setActivePlaylistId(null);
      await TrackPlayer.reset();
    }
  }, [activePlaylistId]);

  const removeTrack = useCallback(async (playlistId: string, trackUrl: string) => {
    setPlaylists(prev =>
      prev.map(p => (p.id === playlistId ? { ...p, tracks: p.tracks.filter(t => t.url !== trackUrl) } : p))
    );
    if (globalTrack?.url === trackUrl) {
      await TrackPlayer.reset();
      setGlobalTrack(null);
    }
  }, [globalTrack]);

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

  // ── PLAYBACK ACTIONS ──
  const loadAndPlayTrack = useCallback(async (index: number) => {
    if (!isPlayerReady || !activePlaylist || activePlaylist.tracks.length === 0) return;

    try {
      const queue = await TrackPlayer.getQueue();
      const isQueueAlreadyLoaded =
        queue.length === activePlaylist.tracks.length &&
        queue[0]?.url === activePlaylist.tracks[0]?.url;

      if (isQueueAlreadyLoaded) {
        await TrackPlayer.skip(index);
        await TrackPlayer.play();
      } else {
        const normalizedTracks = activePlaylist.tracks.map(t => ({
          ...t,
          artwork: getArtworkUri(t, artworkCache) || t.artwork || undefined,
        }));

        await TrackPlayer.reset();
        await TrackPlayer.add(normalizedTracks as any);
        await TrackPlayer.skip(index);
        await TrackPlayer.play();

        setOriginalOrder(normalizedTracks);
        setLivePlayerQueue(normalizedTracks);
      }
    } catch {
      await TrackPlayer.reset();
      const formatted = activePlaylist.tracks.map(t => ({
        ...t,
        artwork: getArtworkUri(t, artworkCache) || undefined,
      }));
      await TrackPlayer.add(formatted as any);
      await TrackPlayer.skip(index);
      await TrackPlayer.play();
      setLivePlayerQueue(formatted);
    }

    setIsShuffleActive(false);
  }, [isPlayerReady, activePlaylist, artworkCache]);

  const togglePlay = useCallback(async () => {
    if (isPlaying) await TrackPlayer.pause();
    else await TrackPlayer.play();
  }, [isPlaying]);

  const handlePrev = useCallback(async () => {
    try {
      const { position } = await TrackPlayer.getProgress();
      if (position > 3) {
        await TrackPlayer.seekTo(0);
      } else {
        await TrackPlayer.skipToPrevious();
      }
    } catch {
      await TrackPlayer.seekTo(0).catch(() => {});
    }
  }, []);

  const handleNext = useCallback(async () => {
    try {
      await TrackPlayer.skipToNext();
    } catch {}
  }, []);

  // ── NON-INTERRUPTIVE SHUFFLE ──
  const toggleShuffle = useCallback(async () => {
    if (!isPlayerReady) return;
    const nextShuffle = !isShuffleActive;
    setIsShuffleActive(nextShuffle);

    try {
      const queue = await TrackPlayer.getQueue();
      const currentIndex = await TrackPlayer.getActiveTrackIndex();
      if (currentIndex === undefined || queue.length <= 1) return;

      if (nextShuffle) {
        setOriginalOrder(queue as Track[]);
        const upcoming = queue.slice(currentIndex + 1);
        for (let i = upcoming.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
        }

        await TrackPlayer.remove(
          Array.from({ length: queue.length - currentIndex - 1 }, (_, i) => currentIndex + 1 + i)
        );
        if (upcoming.length > 0) {
          await TrackPlayer.add(upcoming as any);
        }
        setLivePlayerQueue([queue[currentIndex], ...upcoming] as Track[]);
      } else {
        if (originalOrder.length > 0) {
          const playingTrack = queue[currentIndex];
          const origUpcoming = originalOrder.filter(t => t.url !== playingTrack.url);
          await TrackPlayer.remove(
            Array.from({ length: queue.length - currentIndex - 1 }, (_, i) => currentIndex + 1 + i)
          );
          if (origUpcoming.length > 0) {
            await TrackPlayer.add(origUpcoming as any);
          }
          setLivePlayerQueue([playingTrack, ...origUpcoming] as Track[]);
        }
      }
    } catch (err) {
      console.warn('Shuffle error:', err);
    }
  }, [isPlayerReady, isShuffleActive, originalOrder]);

  // ── REPEAT MODES (Off -> All -> One) ──
  const toggleRepeat = useCallback(async () => {
    const nextIndex = (repeatModeIndex + 1) % 3;
    setRepeatModeIndex(nextIndex);

    if (nextIndex === 0) {
      await TrackPlayer.setRepeatMode(RepeatMode.Off);
    } else if (nextIndex === 1) {
      await TrackPlayer.setRepeatMode(RepeatMode.Queue);
    } else if (nextIndex === 2) {
      await TrackPlayer.setRepeatMode(RepeatMode.Track);
    }
  }, [repeatModeIndex]);

  // ── QUEUE REORDERING & REMOVAL ──
  const handleMoveQueueTrack = useCallback(async (fromIndex: number, toIndex: number) => {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= livePlayerQueue.length || toIndex >= livePlayerQueue.length) return;

    const updated = [...livePlayerQueue];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    setLivePlayerQueue(updated);

    try {
      const activeIndex = await TrackPlayer.getActiveTrackIndex();
      if (activeIndex !== undefined) {
        const queue = await TrackPlayer.getQueue();
        await TrackPlayer.remove(
          Array.from({ length: queue.length - activeIndex - 1 }, (_, i) => activeIndex + 1 + i)
        );
        const upcoming = updated.slice(activeIndex + 1);
        if (upcoming.length > 0) {
          await TrackPlayer.add(upcoming as any);
        }
      }
    } catch {}
  }, [livePlayerQueue]);

  const handleRemoveQueueTrack = useCallback(async (index: number) => {
    if (index < 0 || index >= livePlayerQueue.length) return;
    const updated = livePlayerQueue.filter((_, i) => i !== index);
    setLivePlayerQueue(updated);
    try {
      await TrackPlayer.remove(index);
    } catch {}
  }, [livePlayerQueue]);

  // ── CONTEXT MENU CONTROLLERS ──
  const openPlaylistMenu = useCallback((evt: any, playlistId: string, title: string) => {
    const { pageX, pageY } = evt.nativeEvent;
    setActiveMenu({ type: 'playlist', playlistId, title, x: pageX, y: pageY });
  }, []);

  const openTrackMenu = useCallback((evt: any, track: Track) => {
    const { pageX, pageY } = evt.nativeEvent;
    setActiveMenu({
      type: 'track',
      playlistId: activePlaylistId || 'local_files',
      trackUrl: track.url,
      title: track.title,
      track,
      x: pageX,
      y: pageY,
    });
  }, [activePlaylistId]);

  const executeMenuAction = useCallback(async (action: string) => {
    if (!activeMenu) return;

    if (activeMenu.type === 'track') {
      const track = activeMenu.track;
      if (!track) return;

      if (action === 'play_now') {
        await TrackPlayer.reset();
        await TrackPlayer.add([{
          ...track,
          artwork: getArtworkUri(track, artworkCache) || undefined,
        } as any]);
        await TrackPlayer.play();
        setGlobalTrack(track);
        setLivePlayerQueue([track]);
      } else if (action === 'play_next') {
        const activeIndex = await TrackPlayer.getActiveTrackIndex();
        const nextIndex = activeIndex !== undefined ? activeIndex + 1 : 0;
        await TrackPlayer.add([{
          ...track,
          artwork: getArtworkUri(track, artworkCache) || undefined,
        } as any], nextIndex);
        const q = await TrackPlayer.getQueue();
        setLivePlayerQueue(q as Track[]);
      } else if (action === 'add_to_queue') {
        await TrackPlayer.add([{
          ...track,
          artwork: getArtworkUri(track, artworkCache) || undefined,
        } as any]);
        const q = await TrackPlayer.getQueue();
        setLivePlayerQueue(q as Track[]);
      } else if (action === 'song_info') {
        setSelectedSongInfo(track);
        setShowSongInfo(true);
      } else if (action === 'add_to_playlist') {
        setTrackForPlaylistPicker(track);
        setShowPlaylistPicker(true);
      } else if (action === 'remove_track') {
        removeTrack(activeMenu.playlistId, activeMenu.trackUrl);
      }
    } else if (activeMenu.type === 'playlist') {
      if (action === 'change_cover') {
        pickPlaylistCover(activeMenu.playlistId);
      } else if (action === 'delete_playlist') {
        deletePlaylist(activeMenu.playlistId);
      }
    }

    setActiveMenu(null);
  }, [activeMenu, artworkCache, removeTrack, pickPlaylistCover, deletePlaylist]);

  // ── YOUTUBE DOWNLOAD COMPLETION HANDLER ──
  const handleYouTubeDownloadComplete = useCallback(async (track: { url: string; title: string; artist: string; id: string; artwork?: string }) => {
    if (track.artwork) {
      setArtworkCache(prev => ({ ...prev, [track.url]: track.artwork! }));
    }

    addTrackToPlaylistById('vp_downloads', track as Track);

    try {
      await TrackPlayer.reset();
      await TrackPlayer.add([track as any]);
      await TrackPlayer.play();
      setGlobalTrack(track as Track);
      setLivePlayerQueue([track as Track]);
    } catch {}
  }, [addTrackToPlaylistById]);

  // ── LIST RENDERERS (Optimized & Memoized) ──
  const renderTrackItem = useCallback(({ item, index }: { item: Track; index: number }) => {
    return (
      <TrackRow
        track={item}
        index={index}
        isActive={globalTrack?.url === item.url}
        isPlaying={isPlaying}
        art={getArtworkUri(item, artworkCache) || undefined}
        accentColor={accentColor}
        onPress={loadAndPlayTrack}
        onMenu={(e) => openTrackMenu(e, item)}
      />
    );
  }, [globalTrack, isPlaying, artworkCache, accentColor, loadAndPlayTrack, openTrackMenu]);

  const renderPlaylistItem = useCallback(({ item, index }: { item: Playlist; index: number }) => (
    <PlaylistCard
      item={item}
      index={index}
      accentColor={accentColor}
      artworkCache={artworkCache}
      onPress={() => setActivePlaylistId(item.id)}
      onPickCover={() => pickPlaylistCover(item.id)}
      onMenu={(e: any) => openPlaylistMenu(e, item.id, item.name)}
    />
  ), [accentColor, artworkCache, pickPlaylistCover, openPlaylistMenu]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* ── STANDALONE FLOATING QUICK PLAYER (When opened via external file) ── */}
      {isStandaloneFloatingMode ? (
        <View style={StyleSheet.absoluteFill}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={50} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5,5,8,0.75)' }]} />
          
          <QuickPlayPopup
            visible={showQuickPlay}
            track={quickPlayTrack}
            artUri={quickPlayTrack ? getArtworkUri(quickPlayTrack, artworkCache) : null}
            accentColor={accentColor}
            isPlaying={isPlaying}
            isAudioLoading={isAudioLoading}
            onTogglePlay={togglePlay}
            onOpenFullPlayer={() => {
              setIsStandaloneFloatingMode(false);
              setShowQuickPlay(false);
              setIsFullScreen(true);
            }}
            onAddToLocalFiles={() => {
              if (quickPlayTrack) {
                addTrackToPlaylistById('local_files', quickPlayTrack);
              }
            }}
            onClose={() => {
              setShowQuickPlay(false);
              BackHandler.exitApp();
            }}
          />
        </View>
      ) : (
        <>
          {/* ── AMBIENT PALM TREE BACKDROP LAYER (SUBTLE & STYLIZED) ── */}
          <View style={styles.ambientPalmBackdrop} pointerEvents="none">
            <Image
              source={require('./assets/palm_trees_cluster.png')}
              style={styles.ambientPalmImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['#030305', 'rgba(3,3,5,0.88)', '#030305']}
              style={StyleSheet.absoluteFill}
            />
          </View>

          {/* ── GTA VI / VICE CITY ANIMATED PALM TREE ZOOM INTRO ── */}
          <IntroOverlay
            visible={showIntro}
            onFinish={() => setShowIntro(false)}
            accentColor={accentColor}
          />

          {!activePlaylistId ? (
            <View style={styles.mainView}>
              <AmbientGlow accentColor={accentColor} />

              {/* ── Library Header ── */}
              <Animated.View style={{ opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }}>
                <View style={styles.header}>
                  <Text style={styles.headerTitle}>Library</Text>
                  <View style={styles.headerActions}>
                    <ScaleButton onPress={() => setShowAddAction(true)}>
                      <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                        <Plus color={accentColor} size={22} />
                      </View>
                    </ScaleButton>
                    <ScaleButton onPress={() => setShowSettings(true)}>
                      <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                        <Sliders color={accentColor} size={20} />
                      </View>
                    </ScaleButton>
                    <ScaleButton onPress={() => setShowCredits(true)}>
                      <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                        <Info color={accentColor} size={20} />
                      </View>
                    </ScaleButton>
                  </View>
                </View>
              </Animated.View>

              {/* ── Search Bar ── */}
              <Animated.View style={{ opacity: searchAnim, transform: [{ translateY: searchAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
                <SearchBar value={librarySearch.query} onChangeText={librarySearch.setQuery} placeholder="Search playlists..." />
              </Animated.View>

              {/* ── Statistics Row ── */}
              <Animated.View style={{ opacity: searchAnim, paddingHorizontal: 20, marginBottom: 12, flexDirection: 'row', gap: 10 }}>
                <View style={[styles.statBadge, { backgroundColor: `${accentColor}12` }]}>
                  <Music color={accentColor} size={14} />
                  <Text style={[styles.statText, { color: accentColor }]}>
                    {playlists.reduce((sum, p) => sum + p.tracks.length, 0)} tracks
                  </Text>
                </View>
                <View style={[styles.statBadge, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
                  <Folder color="rgba(255,255,255,0.4)" size={14} />
                  <Text style={styles.statText}>{playlists.length} playlists</Text>
                </View>
              </Animated.View>

              {/* ── Create Playlist Input ── */}
              {isCreatingPlaylist && (
                <MountReveal>
                  <View style={styles.createBox}>
                    <TextInput
                      style={styles.createInput}
                      placeholder="New Playlist Name..."
                      placeholderTextColor="#555"
                      value={newPlaylistName}
                      onChangeText={setNewPlaylistName}
                      autoFocus
                    />
                    <ScaleButton onPress={createPlaylist}>
                      <View style={[styles.createBtn, { backgroundColor: accentColor }]}>
                        <Text style={styles.createBtnText}>Create</Text>
                      </View>
                    </ScaleButton>
                  </View>
                </MountReveal>
              )}

              {/* ── Playlists FlatList ── */}
              <Animated.View style={{ flex: 1, opacity: listAnim, transform: [{ translateY: listAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
                {filteredPlaylists.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Music color="rgba(255,255,255,0.15)" size={48} />
                    <Text style={styles.emptyText}>
                      {librarySearch.debounced ? 'No playlists match your search' : 'No playlists yet. Tap + to add music or create a playlist.'}
                    </Text>
                  </View>
                ) : (
                  <FlatList
                    data={filteredPlaylists}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.listContainer}
                    renderItem={renderPlaylistItem}
                    showsVerticalScrollIndicator={false}
                  />
                )}
              </Animated.View>
            </View>
          ) : (
            <View style={styles.mainView}>
              <AmbientGlow accentColor={accentColor} />

              {/* ── Active Playlist Header ── */}
              <View style={styles.header}>
                <ScaleButton onPress={() => { setActivePlaylistId(null); playlistSearch.setQuery(''); }}>
                  <View style={styles.headerBtn}><ArrowLeft color="white" size={24} /></View>
                </ScaleButton>
                <Text style={styles.headerTitle} numberOfLines={1}>{activePlaylist?.name}</Text>
                
                {activePlaylist?.id === 'local_files' ? (
                  <ScaleButton onPress={scanEntireStorageForLocalFiles}>
                    <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                      {isScanningStorage ? <ActivityIndicator color={accentColor} size="small" /> : <RefreshCw color={accentColor} size={20} />}
                    </View>
                  </ScaleButton>
                ) : activePlaylist?.id === 'vp_downloads' ? (
                  <ScaleButton onPress={() => setShowYouTubeDownloader(true)}>
                    <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                      <Download color={accentColor} size={20} />
                    </View>
                  </ScaleButton>
                ) : (
                  <ScaleButton onPress={pickCustomFolderForPlaylist}>
                    <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                      {isScanningStorage ? <ActivityIndicator color={accentColor} size="small" /> : <FolderOpen color={accentColor} size={20} />}
                    </View>
                  </ScaleButton>
                )}
              </View>

              <SearchBar value={playlistSearch.query} onChangeText={playlistSearch.setQuery} placeholder="Search tracks..." />

              {isScanningStorage && (
                <View style={styles.scanningBox}>
                  <ActivityIndicator color={accentColor} size="small" />
                  <Text style={styles.scanningText}>Scanning device storage & indexing artwork metadata...</Text>
                </View>
              )}

              {activePlaylist?.tracks.length === 0 ? (
                <View style={styles.emptyBox}>
                  {activePlaylist?.id === 'local_files' ? (
                    <>
                      <FolderOpen color="rgba(255,255,255,0.15)" size={48} />
                      <Text style={styles.emptyText}>Local Files playlist is empty.</Text>
                      <ScaleButton onPress={scanEntireStorageForLocalFiles}>
                        <View style={[styles.actionCtaBtn, { backgroundColor: accentColor }]}>
                          <RefreshCw color="#fff" size={18} />
                          <Text style={styles.actionCtaBtnText}>Scan Device Storage</Text>
                        </View>
                      </ScaleButton>
                    </>
                  ) : activePlaylist?.id === 'vp_downloads' ? (
                    <>
                      <PlaySquare color="rgba(255,255,255,0.15)" size={48} />
                      <Text style={styles.emptyText}>No YouTube downloads yet.</Text>
                      <ScaleButton onPress={() => setShowYouTubeDownloader(true)}>
                        <View style={[styles.actionCtaBtn, { backgroundColor: accentColor }]}>
                          <Download color="#fff" size={18} />
                          <Text style={styles.actionCtaBtnText}>Download Music from YouTube</Text>
                        </View>
                      </ScaleButton>
                    </>
                  ) : (
                    <>
                      <FolderOpen color="rgba(255,255,255,0.15)" size={48} />
                      <Text style={styles.emptyText}>Empty playlist. Tap folder icon to scan music.</Text>
                    </>
                  )}
                </View>
              ) : filteredTracks.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Search color="rgba(255,255,255,0.15)" size={48} />
                  <Text style={styles.emptyText}>No tracks match your search</Text>
                </View>
              ) : (
                <FlatList
                  data={filteredTracks}
                  keyExtractor={item => item.url}
                  initialNumToRender={14}
                  maxToRenderPerBatch={10}
                  windowSize={5}
                  updateCellsBatchingPeriod={50}
                  removeClippedSubviews={true}
                  getItemLayout={(_, index) => ({ length: 72, offset: 72 * index, index })}
                  renderItem={renderTrackItem}
                  contentContainerStyle={{ paddingBottom: 140 }}
                />
              )}
            </View>
          )}

          {/* ── Mini Player at bottom ── */}
          {globalTrack && !isFullScreen && (
            <MiniPlayer
              globalTrack={globalTrack}
              globalCachedArt={globalCachedArt}
              accentColor={accentColor}
              isPlaying={isPlaying}
              isAudioLoading={isAudioLoading}
              onTogglePlay={togglePlay}
              onOpenFullScreen={() => {
                setShowQueuePanel(false);
                setIsFullScreen(true);
              }}
            />
          )}

          {/* ── Fullscreen Player Modal ── */}
          <Modal
            visible={isFullScreen}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => {
              if (showQueuePanel) setShowQueuePanel(false);
              else setIsFullScreen(false);
            }}
            statusBarTranslucent
          >
            <View style={styles.fullScreenContainer}>
              <View style={StyleSheet.absoluteFill}>
                {globalCachedArt ? (
                  <Image source={{ uri: globalCachedArt }} style={StyleSheet.absoluteFill} blurRadius={60} resizeMode="cover" />
                ) : (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: accentColor }]} />
                )}
                <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={50} reducedTransparencyFallbackColor="#121216" />
                <LinearGradient colors={['rgba(8,8,14,0.3)', '#050508']} style={StyleSheet.absoluteFill} />
                {globalCachedArt && <View style={[StyleSheet.absoluteFill, { backgroundColor: accentColor, opacity: 0.08 }]} />}
              </View>

              <View style={styles.fullScreenContent}>
                {/* Top Bar */}
                <View style={styles.fullTopBar}>
                  <ScaleButton onPress={() => { setShowQueuePanel(false); setIsFullScreen(false); }} activeScale={0.85}>
                    <View style={styles.fullTopBtn}><ChevronDown color="white" size={28} /></View>
                  </ScaleButton>
                  <Text style={styles.nowPlayingLabel}>NOW PLAYING</Text>
                  <ScaleButton onPress={() => openTrackMenu({ nativeEvent: { pageX: width - 30, pageY: 60 } }, globalTrack!)}>
                    <View style={styles.fullTopBtn}><MoreVertical color="white" size={20} /></View>
                  </ScaleButton>
                </View>

                {/* Tactile 3D Artwork with Swipe Gestures */}
                <View style={{ flex: 1, zIndex: 1 }}>
                  <Tactile3DArtwork
                    artUri={globalCachedArt}
                    accentColor={accentColor}
                    onSwipeLeft={handleNext}
                    onSwipeRight={handlePrev}
                  />
                </View>

                {/* Track Info, Visualizer & Controls */}
                <View style={styles.fullBottomSection}>
                  <View style={styles.fullTrackInfoRow}>
                    <View style={styles.fullTrackTexts}>
                      <Text style={styles.fullTitle} numberOfLines={1}>{globalTrack?.title || 'Unknown'}</Text>
                      <Text style={styles.fullArtist} numberOfLines={1}>{globalTrack?.artist || 'Unknown Artist'}</Text>
                    </View>
                    {isPlaying && <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />}
                  </View>

                  {/* Scrubber */}
                  <CustomScrubber accentColor={accentColor} />

                  {/* Perfectly Balanced & Centered Playback Controls Bar */}
                  <View style={styles.fullControls}>
                    <ScaleButton onPress={toggleShuffle} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={styles.controlIconWrap}>
                        <Shuffle color={isShuffleActive ? accentColor : 'rgba(255,255,255,0.4)'} size={22} />
                      </View>
                    </ScaleButton>

                    <ScaleButton onPress={handlePrev} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={styles.controlIconWrap}>
                        <SkipBack color="white" size={32} fill="white" />
                      </View>
                    </ScaleButton>

                    <ScaleButton onPress={togglePlay} activeScale={0.88}>
                      <View style={styles.mainPlayWrap}>
                        {isPlaying && <View style={[styles.playGlowRing, { backgroundColor: accentColor }]} />}
                        <View style={[styles.mainPlayBtn, { backgroundColor: accentColor }]}>
                          {isAudioLoading ? (
                            <ActivityIndicator color="#fff" size="large" />
                          ) : isPlaying ? (
                            <Pause color="#fff" size={34} fill="#fff" />
                          ) : (
                            <Play color="#fff" size={34} fill="#fff" />
                          )}
                        </View>
                      </View>
                    </ScaleButton>

                    <ScaleButton onPress={handleNext} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={styles.controlIconWrap}>
                        <SkipForward color="white" size={32} fill="white" />
                      </View>
                    </ScaleButton>

                    <ScaleButton onPress={toggleRepeat} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={styles.controlIconWrap}>
                        {repeatModeIndex === 2 ? (
                          <Repeat1 color={accentColor} size={22} />
                        ) : (
                          <Repeat color={repeatModeIndex === 1 ? accentColor : 'rgba(255,255,255,0.4)'} size={22} />
                        )}
                      </View>
                    </ScaleButton>

                    <ScaleButton onPress={() => setShowQueuePanel(v => !v)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                      <View style={styles.controlIconWrap}>
                        <ListMusic color={showQueuePanel ? accentColor : 'rgba(255,255,255,0.4)'} size={22} />
                      </View>
                    </ScaleButton>
                  </View>
                </View>
              </View>

              {/* ── Draggable Instagram/iOS Style Queue Sheet ── */}
              <QueuePanel
                visible={showQueuePanel}
                onClose={() => setShowQueuePanel(false)}
                queue={livePlayerQueue}
                currentTrack={globalTrack}
                isPlaying={isPlaying}
                accentColor={accentColor}
                artworkCache={artworkCache}
                onTrackSelect={async (idx) => {
                  try {
                    await TrackPlayer.skip(idx);
                    await TrackPlayer.play();
                  } catch {}
                }}
                onMoveTrack={handleMoveQueueTrack}
                onRemoveTrack={handleRemoveQueueTrack}
              />
            </View>
          </Modal>

          {/* ── Add Action Selection Modal (+ Button) ── */}
          <AddActionModal
            visible={showAddAction}
            accentColor={accentColor}
            onClose={() => setShowAddAction(false)}
            onCreatePlaylist={() => setIsCreatingPlaylist(true)}
            onDownloadYouTube={() => setShowYouTubeDownloader(true)}
          />

          {/* ── YouTube Downloader Modal ── */}
          <YouTubeDownloaderModal
            visible={showYouTubeDownloader}
            accentColor={accentColor}
            onClose={() => setShowYouTubeDownloader(false)}
            onDownloadComplete={handleYouTubeDownloadComplete}
          />

          {/* ── External Audio Quick Play Floating Modal (In-App Trigger) ── */}
          <QuickPlayPopup
            visible={showQuickPlay && !isStandaloneFloatingMode}
            track={quickPlayTrack}
            artUri={quickPlayTrack ? getArtworkUri(quickPlayTrack, artworkCache) : null}
            accentColor={accentColor}
            isPlaying={isPlaying}
            isAudioLoading={isAudioLoading}
            onTogglePlay={togglePlay}
            onOpenFullPlayer={() => {
              setShowQuickPlay(false);
              setIsFullScreen(true);
            }}
            onAddToLocalFiles={() => {
              if (quickPlayTrack) {
                addTrackToPlaylistById('local_files', quickPlayTrack);
              }
            }}
            onClose={() => setShowQuickPlay(false)}
          />

          {/* ── Song Info Modal ── */}
          <SongInfoModal
            visible={showSongInfo}
            track={selectedSongInfo}
            artUri={selectedSongInfo ? getArtworkUri(selectedSongInfo, artworkCache) : null}
            accentColor={accentColor}
            onClose={() => setShowSongInfo(false)}
          />

          {/* ── Playlist Picker Modal ── */}
          <PlaylistPickerModal
            visible={showPlaylistPicker}
            playlists={playlists}
            accentColor={accentColor}
            onClose={() => setShowPlaylistPicker(false)}
            onSelectPlaylist={(pid) => {
              if (trackForPlaylistPicker) {
                addTrackToPlaylistById(pid, trackForPlaylistPicker);
              }
            }}
            onCreateAndAdd={(pName) => {
              if (trackForPlaylistPicker) {
                createPlaylistAndAddTrack(pName, trackForPlaylistPicker);
              }
            }}
          />

          {/* ── Spotify-Style Left-Side Sliding Producer Dashboard ── */}
          <SettingsSheet
            visible={showSettings}
            accentColor={accentColor}
            pauseOnInterrupt={pauseOnInterrupt}
            cacheSizeMB={cacheSizeMB}
            onClose={() => setShowSettings(false)}
            onSetAccentColor={setAccentColor}
            onTogglePauseOnInterrupt={() => setPauseOnInterrupt(v => !v)}
            onClearCache={clearArtworkCache}
            onReplayIntro={() => setShowIntro(true)}
            onScanDeviceStorage={scanEntireStorageForLocalFiles}
          />

          {/* ── Draggable Developer Credits Sheet ── */}
          <CreditsSheet
            visible={showCredits}
            accentColor={accentColor}
            onClose={() => setShowCredits(false)}
          />

          {/* ── Frosted Glass Context Menu ── */}
          {activeMenu && (
            <ContextMenu
              menu={activeMenu}
              onClose={() => setActiveMenu(null)}
              onAction={executeMenuAction}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030305', paddingTop: STATUSBAR_HEIGHT },
  mainView: { flex: 1, backgroundColor: 'transparent' },

  ambientPalmBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
    overflow: 'hidden',
  },
  ambientPalmImage: {
    position: 'absolute',
    bottom: -height * 0.1,
    alignSelf: 'center',
    width: width * 1.2,
    height: height * 0.8,
    opacity: 0.08,
    tintColor: '#a855f7',
  },

  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 30, fontWeight: '800', flex: 1, marginLeft: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },

  statBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600' },

  createBox: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  createInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff', padding: 16, borderRadius: 14, fontSize: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  createBtn: { justifyContent: 'center', alignItems: 'center', minWidth: 112, height: 56, paddingHorizontal: 24, borderRadius: 16 },
  createBtnText: { color: '#fff', fontWeight: '800', fontSize: 16, letterSpacing: 0.2 },
  listContainer: { paddingHorizontal: 16, paddingBottom: 140, paddingTop: 4 },
  emptyBox: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyText: { color: 'rgba(255,255,255,0.35)', textAlign: 'center', marginTop: 16, fontSize: 14, lineHeight: 22 },

  actionCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
    marginTop: 20,
  },
  actionCtaBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },

  fullScreenContainer: { flex: 1, backgroundColor: '#000' },
  fullScreenContent: { flex: 1, paddingHorizontal: 24, paddingTop: STATUSBAR_HEIGHT + 12, paddingBottom: 36 },
  fullTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  fullTopBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' },
  nowPlayingLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '800', letterSpacing: 3 },

  fullBottomSection: { flex: 0, justifyContent: 'flex-end' },
  fullTrackInfoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  fullTrackTexts: { flex: 1, paddingRight: 16 },
  fullTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  fullArtist: { color: 'rgba(255,255,255,0.65)', fontSize: 15, fontWeight: '500' },

  fullControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginTop: 10,
  },
  controlIconWrap: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainPlayWrap: { justifyContent: 'center', alignItems: 'center' },
  playGlowRing: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: 43,
    opacity: 0.25,
  },
  mainPlayBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 12,
  },

  scanningBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 10 },
  scanningText: { color: 'rgba(255,255,255,0.5)', fontSize: 13 },
});
