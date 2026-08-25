import { extractMetadata } from './src/services/media/artworkExtractor';
import { processMetadataInChunks, prioritizeExtraction, markAsExtracted } from './src/services/media/queueService';
import { AmbientGlow } from './src/components/common/AmbientGlow';
import { getArtworkUri } from './src/utils/getArtworkUri';

import { MountReveal } from './src/components/common/MountReveal';
import { MiniPlayer } from './src/components/player/MiniPlayer';
import { CustomScrubber } from './src/components/player/CustomScrubber';
import { Tactile3DArtwork } from './src/components/player/TactileArtwork';
import { ContextMenu } from './src/components/sheets/ContextMenu';


import { GlassCard } from './src/components/common/GlassCard';
import { ScaleButton } from './src/components/common/ScaleButton';
import { PlaylistCard } from './src/components/library/PlaylistCard';
import { TrackRow } from './src/components/library/TrackRow';
import { AudioVisualizer } from './src/components/player/AudioVisualizer';

import { SearchBar } from './src/components/common/SearchBar';
import { useBottomSheet } from './src/hooks/useBottomSheet';
import { useDebouncedSearch } from './src/hooks/useDebouncedSearch';
import { scanFolderForAudio } from './src/services/media/fileScanner';
import { formatTime } from './src/utils/formatTime';



import { Buffer } from 'buffer';
if (typeof global.Buffer === 'undefined') { global.Buffer = Buffer; }

import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import {
 StyleSheet, Text, View, TouchableOpacity, Dimensions, Modal, Pressable, Animated,
 TextInput, Easing, Image, BackHandler, Platform, FlatList, ActivityIndicator,
 StatusBar, Linking, PanResponder, Switch, Vibration, ScrollView,
} from 'react-native';
import * as ScopedStorage from 'react-native-scoped-storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import TrackPlayer, {
  State, usePlaybackState, useProgress, Capability,
  AppKilledPlaybackBehavior, Event, useTrackPlayerEvents, RepeatMode,
} from 'react-native-track-player';
import LinearGradient from 'react-native-linear-gradient';
import { BlurView } from '@react-native-community/blur';
import {
  Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, ChevronDown,
  Music, Plus, Folder, ArrowLeft, Search, Info, ExternalLink, Settings,
  HardDrive, Trash2, Palette, MoreVertical, FolderOpen, X, ChevronRight,
  Volume2, Sliders
} from 'lucide-react-native';

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════

const { width, height } = Dimensions.get('window');
const STATUSBAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0;
const SCREEN = { width, height };

const GIF_REVEAL_MS = 1600;
const TRACK_ROW_H = 72;
const METADATA_READ_BYTES = 256 * 1024; // 256KB - Fast and efficient read

const STORAGE_KEYS = {
  playlists: 'vp_player_playlists_v3',
  accent: 'vp_player_accent_v3',
  pauseOnInterrupt: 'vp_player_pause_on_interrupt_v3',
  musicFolder: 'vp_player_music_folder_v3',
};


const ACCENT_PALETTE = [
  { name: 'Crimson', color: '#fa243c' },
  { name: 'Cyan', color: '#00e5ff' },
  { name: 'Violet', color: '#a855f7' },
  { name: 'Lime', color: '#a3e635' },
  { name: 'Amber', color: '#fbbf24' },
  { name: 'Rose', color: '#fb7185' },
  { name: 'Sky', color: '#38bdf8' },
  { name: 'Emerald', color: '#34d399' },
];

type Track = { url: string; title: string; artist: string; id: string; artwork?: string | null };
type Playlist = { id: string; name: string; tracks: Track[]; cover?: string | null };
type Picture = { mime: string; base64: string };
type FolderRef = { uri: string; name: string };
type MenuData =
  | { type: 'playlist'; playlistId: string; title: string; x: number; y: number }
  | { type: 'track'; playlistId: string; trackUrl: string; title: string; x: number; y: number }
  | null;






















const deriveAutoPlaylistCover = (tracks: Track[], currentCover?: string | null) => {
  if (currentCover) return currentCover;
  const firstArtwork = tracks.find(track => typeof track.artwork === 'string' && track.artwork)?.artwork;
  return firstArtwork || null;
};


export default function App() {
  const introOverlayOpacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const vpOpacity = useRef(new Animated.Value(0)).current;
  const vpScale = useRef(new Animated.Value(0.85)).current;
  const accentLineScale = useRef(new Animated.Value(0)).current;
  const playerTextOpacity = useRef(new Animated.Value(0)).current;
  const playerTextTranslateY = useRef(new Animated.Value(10)).current;
  const [showIntro, setShowIntro] = useState(false);

  const [introMounted, setIntroMounted] = useState(false);
  const [headerAnim] = useState(new Animated.Value(1));
  const [searchAnim] = useState(new Animated.Value(1));
  const [listAnim] = useState(new Animated.Value(1));

  const triggerEntranceAnims = useCallback(() => {
    Animated.parallel([
      Animated.timing(headerAnim, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(searchAnim, { toValue: 1, duration: 500, delay: 80, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(listAnim, { toValue: 1, duration: 500, delay: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [headerAnim, searchAnim, listAnim]);

  const [showCredits, setShowCredits] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MenuData>(null);
  const [cacheSizeMB, setCacheSizeMB] = useState('0.00');
  const [pauseOnInterrupt, setPauseOnInterrupt] = useState(true);
  const [accentColor, setAccentColor] = useState('#fa243c');
  const [isScanningFolder, setIsScanningFolder] = useState(false);
  const [scanOverlayVisible, setScanOverlayVisible] = useState(false);
const [scanStatusText, setScanStatusText] = useState('');
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [artworkCache, setArtworkCache] = useState<Record<string, string>>({});
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [globalTrack, setGlobalTrack] = useState<any>(null);
  const [isRepeatActive, setIsRepeatActive] = useState(false);
  const [isShuffleActive, setIsShuffleActive] = useState(false);
  const [originalOrder, setOriginalOrder] = useState<Track[]>([]);

  const librarySearch = useDebouncedSearch(250);
  const playlistSearch = useDebouncedSearch(250);

  const playbackState = usePlaybackState();
  const isPlaying = playbackState.state === State.Playing;
  const isAudioLoading = playbackState.state === State.Buffering || playbackState.state === State.Connecting;

 ;

// ✅ FAST, LAG-FREE STATE MAPPING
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
  useEffect(() => {
    const setup = async () => {
      try {
        await TrackPlayer.setupPlayer();
        await TrackPlayer.updateOptions({
          android: {
            alwaysPauseOnInterruption: true,
            appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
          },
          capabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious, Capability.SeekTo, Capability.Stop],
          compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious],
        });
        setIsPlayerReady(true);
      } catch { setIsPlayerReady(true); }
    };
    setup();
  }, []);



// Reference to hold our extraction timer
  const extractionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async (event) => {
    if (event.index !== undefined) {
      const track = await TrackPlayer.getTrack(event.index);
      if (!track) return;
      setGlobalTrack(track);

      if (extractionTimeoutRef.current) {
        clearTimeout(extractionTimeoutRef.current);
      }

      extractionTimeoutRef.current = setTimeout(async () => {
        let finalArt = artworkCache[track.url];
        let finalTitle = track.title;
        let finalArtist = track.artist;

        // If it's NOT in the cache, JIT intercept it!
        if (track.url && !finalArt) {
          prioritizeExtraction(track.url);
          const meta = await extractMetadata(track.url);
          
          if (meta.coverUri) {
            finalArt = meta.coverUri;
            setArtworkCache(prev => ({ ...prev, [track.url]: finalArt! }));
            markAsExtracted(track.url);
          }
          if (meta.title) finalTitle = meta.title;
          if (meta.artist) finalArtist = meta.artist;
        }

        // 🔥 THE BLUR FIX: ALWAYS update the Native Track Player here!
        // This forces Android to render the 2MB High-Res file on the lockscreen
        await TrackPlayer.updateMetadataForTrack(event.index!, {
          artwork: finalArt, 
          title: finalTitle,
          artist: finalArtist
        }).catch(() => {});

      }, 300); // 300ms debounce protects against rapid skipping
    }
  });
  useEffect(() => {
    const onBackPress = () => {
      if (activeMenu) { setActiveMenu(null); return true; }
      if (showSettings) { setShowSettings(false); return true; }
      if (showCredits) { setShowCredits(false); return true; }
      if (isFullScreen) { setIsFullScreen(false); return true; }
      if (activePlaylistId) { setActivePlaylistId(null); playlistSearch.setQuery(''); return true; }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler?.remove?.();
  }, [isFullScreen, activePlaylistId, showCredits, showSettings, activeMenu, playlistSearch]);

  useEffect(() => {
    (async () => {
      try {
        const [rawPlaylists, rawAccent, rawPause] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.playlists),
          AsyncStorage.getItem(STORAGE_KEYS.accent),
          AsyncStorage.getItem(STORAGE_KEYS.pauseOnInterrupt),
        ]);
        if (rawPlaylists) {
          const parsed = JSON.parse(rawPlaylists);
          if (Array.isArray(parsed) && parsed.length > 0) setPlaylists(parsed);
        }
        if (rawAccent) setAccentColor(rawAccent);
        if (rawPause) setPauseOnInterrupt(rawPause === 'true');
      } catch { }
      finally { setDataLoaded(true); }
    })();
  }, []);

  useEffect(() => { if (dataLoaded) AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists)).catch(() => {}); }, [playlists, dataLoaded]);
  useEffect(() => { if (dataLoaded) AsyncStorage.setItem(STORAGE_KEYS.accent, accentColor).catch(() => {}); }, [accentColor, dataLoaded]);
// LOCKSCREEN FIX: Pass capabilities EVERY time options update so they don't disappear
  useEffect(() => {
    if (!dataLoaded) return;
    AsyncStorage.setItem(STORAGE_KEYS.pauseOnInterrupt, String(pauseOnInterrupt)).catch(() => {});
    
    TrackPlayer.updateOptions({ 
      android: { 
        alwaysPauseOnInterruption: pauseOnInterrupt, 
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification 
      },
      // You MUST pass these again, or Android deletes the lockscreen buttons!
      capabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious, Capability.SeekTo, Capability.Stop],
      compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext, Capability.SkipToPrevious],
    }).catch(() => {});
  }, [pauseOnInterrupt, dataLoaded]);

  const calculateCacheSize = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.CachesDirectoryPath);
      let totalBytes = 0;
      files.forEach(f => { if (f.name.startsWith('art_') || f.name.startsWith('cover_')) totalBytes += Number(f.size); });
      setCacheSizeMB((totalBytes / (1024 * 1024)).toFixed(2));
    } catch { }
  }, []);

  const clearArtworkCache = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.CachesDirectoryPath);
      for (const f of files) { if (f.name.startsWith('art_') || f.name.startsWith('cover_')) await RNFS.unlink(f.path); }
      setArtworkCache({});
      calculateCacheSize();
    } catch { }
  }, [calculateCacheSize]);

  useEffect(() => { if (showSettings) calculateCacheSize(); }, [showSettings, calculateCacheSize]);

 const addMusicToPlaylist = useCallback(async () => {
    if (isScanningFolder || !activePlaylistId) return;

    try {
      const dir = await ScopedStorage.openDocumentTree(true);
      if (!dir) return;

      setIsScanningFolder(true);
      setScanOverlayVisible(false); // No heavy modal popups interrupting your screen

      const audioFiles = await scanFolderForAudio(dir.uri);
      const existingTracks = activePlaylist?.tracks ?? [];
      const existingMap = new Map(existingTracks.map(track => [track.url, track]));

      if (audioFiles.length === 0) return;

      // PHASE 1: Populate titles and layouts onto the screen instantly
      const quickTracks: Track[] = audioFiles.map(file => {
        const existing = existingMap.get(file.uri);
        let cleanName = (file.name || 'Unknown').replace(/\.[^/.]+$/, '').replace(/^[\d\s\-_]+/, '');
        let title = cleanName;
        let artist = 'Unknown Artist';

        // Change the split condition to target standard spaced hyphens
        if (cleanName.includes(' - ')) {
          const parts = cleanName.split(' - ');
          title = parts[1].trim(); // Usually standard format is Artist - Title
          artist = parts[0].trim();
        } else if (cleanName.includes('-') && !cleanName.includes('E-Dil')) {
          // Fallback check if it has a tighter hyphen with spaces around it anywhere else
          const parts = cleanName.split('-');
          // Only split if spaces exist around it to avoid catching compound words
          if (cleanName.includes(' -') || cleanName.includes('- ')) {
            title = parts[1]?.trim() || cleanName;
            artist = parts[0]?.trim() || 'Unknown Artist';
          }
        }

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
          if (p.id !== activePlaylistId) return p;
          const mergedMap = new Map((p.tracks ?? []).map(track => [track.url, track]));
          quickTracks.forEach(track => {
            const existing = mergedMap.get(track.url);
            mergedMap.set(track.url, { ...existing, ...track });
          });
          const mergedTracks = Array.from(mergedMap.values()) as Track[];
          return {
            ...p,
            tracks: mergedTracks,
            cover: deriveAutoPlaylistCover(mergedTracks, p.cover),
          };
        })
      );

     // PHASE 2: Run chunked extraction safely in the background thread
      processMetadataInChunks(
        audioFiles,
        existingTracks,
        extractMetadata,
        ({ track }) => {
          // 1. Just update the lightweight cache dictionary (O(1) speed = ZERO LAG)
          if (track.artwork) {
            setArtworkCache(prev => ({ ...prev, [track.url]: track.artwork as string }));
          }

          // ❌ WE DELETED THE `setPlaylists` ARRAY LOOP HERE! 
          // Re-mapping 400 tracks multiple times a second was causing your entire app to freeze.
        },
        3,
        150
      ).catch(err => console.warn("Background scanning task error: ", err));

    } catch (err) {
      console.warn(err);
    } finally {
      setIsScanningFolder(false);
    }
  }, [isScanningFolder, activePlaylistId, activePlaylist]);

  const pickPlaylistCover = useCallback(async (playlistId: string) => {
    try {
      const result = await ScopedStorage.openDocument(true, 'base64');
      if (!result?.data) return;
      if (result.mime && !result.mime.startsWith('image/')) return;
      const ext = result.mime?.includes('png') ? 'png' : 'jpg';
      const destPath = `${RNFS.CachesDirectoryPath}/cover_${playlistId}_${Date.now()}.${ext}`;
      await RNFS.writeFile(destPath, result.data, 'base64');
      setPlaylists(prev => prev.map(p => p.id === playlistId ? { ...p, cover: `file://${destPath}` } : p));
    } catch { }
  }, []);

  const createPlaylist = useCallback(() => {
    if (!newPlaylistName.trim()) return;
    setPlaylists(prev => [...prev, { id: Date.now().toString(), name: newPlaylistName.trim(), tracks: [] }]);
    setNewPlaylistName('');
    setIsCreatingPlaylist(false);
  }, [newPlaylistName]);

const deletePlaylist = useCallback(async (playlistId: string) => {
    setPlaylists(prev => prev.filter(p => p.id !== playlistId));
    
    if (activePlaylistId === playlistId) {
      setActivePlaylistId(null);
      // Kill the Native Android Player if its playlist is destroyed
      await TrackPlayer.reset(); 
    }
  }, [activePlaylistId]);

  const removeTrack = useCallback(async (playlistId: string, trackUrl: string) => {
    setPlaylists(prev => prev.map(p => p.id === playlistId ? { ...p, tracks: p.tracks.filter(t => t.url !== trackUrl) } : p));
    
    // If the user deletes the exact song that is currently playing, stop the player
    if (globalTrack?.url === trackUrl) {
      await TrackPlayer.reset();
    }
  }, [globalTrack]);

const loadAndPlayTrack = useCallback(async (index: number) => {
    if (!isPlayerReady || !activePlaylist) return;

    try {
      const queue = await TrackPlayer.getQueue();
      
      // Check if our current queue matches the active playlist tracks length and first track URL
      const isQueueAlreadyLoaded = queue.length === activePlaylist.tracks.length && 
                                   queue[0]?.url === activePlaylist.tracks[0]?.url;

      if (isQueueAlreadyLoaded) {
        //  INSTANT SWITCH: If the queue is already prepared, just skip directly!
        await TrackPlayer.skip(index);
        await TrackPlayer.play();
      } else {
        // Full load path (only runs when changing playlists entirely)
        const normalizedTracks = activePlaylist.tracks.map(t => ({
          ...t,
          artwork: getArtworkUri(t, artworkCache) || t.artwork || undefined,
        }));

        await TrackPlayer.reset();
        await TrackPlayer.add(normalizedTracks);
        await TrackPlayer.skip(index);
        await TrackPlayer.play();
        
        setOriginalOrder(normalizedTracks);
      }
    } catch (err) {
      // Fallback protective check
      await TrackPlayer.reset();
      const formatted = activePlaylist.tracks.map(t => ({ ...t, artwork: artworkCache[t.url] || undefined }));
      await TrackPlayer.add(formatted);
      await TrackPlayer.skip(index);
      await TrackPlayer.play();
    }

    setIsShuffleActive(false);
    setIsRepeatActive(false);
    await TrackPlayer.setRepeatMode(RepeatMode.Off);
  }, [isPlayerReady, activePlaylist, artworkCache]);

  const togglePlay = useCallback(async () => {
    if (isPlaying) await TrackPlayer.pause();
    else await TrackPlayer.play();
  }, [isPlaying]);

  const handlePrev = useCallback(async () => {
    const { position } = await TrackPlayer.getProgress();
    if (position > 3) await TrackPlayer.seekTo(0);
    else { try { await TrackPlayer.skipToPrevious(); } catch { await TrackPlayer.seekTo(0); } }
  }, []);

  const handleNext = useCallback(async () => {
    try { await TrackPlayer.skipToNext(); } catch { }
  }, []);

  const toggleRepeat = useCallback(async () => {
    if (!isPlayerReady) return;
    const next = !isRepeatActive;
    setIsRepeatActive(next);
    await TrackPlayer.setRepeatMode(next ? RepeatMode.Track : RepeatMode.Off);
  }, [isPlayerReady, isRepeatActive]);

  const toggleShuffle = useCallback(async () => {
    if (!isPlayerReady || !activePlaylist || activePlaylist.tracks.length === 0) return;
    const nextShuffle = !isShuffleActive;
    setIsShuffleActive(nextShuffle);
    if (nextShuffle) {
      const queue = await TrackPlayer.getQueue();
      const currentIndex = await TrackPlayer.getActiveTrackIndex();
      if (currentIndex === undefined) return;
      const currentTrackObj = queue[currentIndex];
      const remaining = queue.filter((_: any, i: number) => i !== currentIndex);
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
      }
      await TrackPlayer.reset();
      await TrackPlayer.add([currentTrackObj, ...remaining]);
      await TrackPlayer.play();
    } else {
      const restoredIndex = originalOrder.findIndex(t => t.url === globalTrack?.url);
      setPlaylists(prev => prev.map(p => p.id === activePlaylistId ? { ...p, tracks: originalOrder } : p));
      const formatted = originalOrder.map(t => ({
  ...t,
  artwork: getArtworkUri(t, artworkCache) || undefined,
}));     await TrackPlayer.reset();
      await TrackPlayer.add(formatted);
      await TrackPlayer.skip(restoredIndex >= 0 ? restoredIndex : 0);
      await TrackPlayer.play();
    }
  }, [isPlayerReady, activePlaylist, isShuffleActive, originalOrder, globalTrack, activePlaylistId, artworkCache]);

  const openPlaylistMenu = useCallback((evt: any, playlistId: string, title: string) => {
    const { pageX, pageY } = evt.nativeEvent;
    setActiveMenu({ type: 'playlist', playlistId, title, x: pageX, y: pageY });
  }, []);

  const openTrackMenu = useCallback((evt: any, url: string, title: string) => {
    const { pageX, pageY } = evt.nativeEvent;
    setActiveMenu({ type: 'track', playlistId: activePlaylistId!, trackUrl: url, title, x: pageX, y: pageY });
  }, [activePlaylistId]);

  const executeMenuAction = useCallback((action: 'remove_track' | 'delete_playlist') => {
    if (!activeMenu) return;
    if (action === 'remove_track' && activeMenu.type === 'track') removeTrack(activeMenu.playlistId, activeMenu.trackUrl);
    else if (action === 'delete_playlist' && activeMenu.type === 'playlist') deletePlaylist(activeMenu.playlistId);
    setActiveMenu(null);
  }, [activeMenu, removeTrack, deletePlaylist]);

  const renderTrackItem = useCallback(({ item }: { item: Track }) => {
    const realIndex = activePlaylist?.tracks.findIndex(t => t.url === item.url) ?? 0;
    return (
      <TrackRow
        track={item}
        index={realIndex}
        isActive={globalTrack?.url === item.url}
        isPlaying={isPlaying}
        art={getArtworkUri(item, artworkCache) || undefined}

        accentColor={accentColor}
        onPress={loadAndPlayTrack}
        onMenu={openTrackMenu}
      />
    );
  }, [activePlaylist, globalTrack, isPlaying, artworkCache, accentColor, loadAndPlayTrack, openTrackMenu]);

  const renderPlaylistItem = useCallback(({ item, index }: { item: Playlist; index: number }) => (
    <PlaylistCard
      item={item}
      index={index}
      onPress={() => setActivePlaylistId(item.id)}
      onPickCover={() => pickPlaylistCover(item.id)}
      onMenu={(e: any) => openPlaylistMenu(e, item.id, item.name)}
    />
    
  ), [pickPlaylistCover, openPlaylistMenu]);

  // Modal animations
  const settingsSheet = useBottomSheet(showSettings, () => setShowSettings(false));
  const creditsSheet = useBottomSheet(showCredits, () => setShowCredits(false));

  return (
    <View style={styles.container}>
    
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {!activePlaylistId ? (
        <View style={styles.mainView}>
          <AmbientGlow accentColor={accentColor} />

          <Animated.View style={{ opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }}>
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Library</Text>
              <View style={styles.headerActions}>
                <ScaleButton onPress={() => setIsCreatingPlaylist(v => !v)}>
                  <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}><Plus color={accentColor} size={22} /></View>
                </ScaleButton>
                <ScaleButton onPress={() => setShowSettings(true)}>
                  <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}><Sliders color={accentColor} size={20} /></View>
                </ScaleButton>
                <ScaleButton onPress={() => setShowCredits(true)}>
                  <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}><Info color={accentColor} size={20} /></View>
                </ScaleButton>
              </View>
            </View>
          </Animated.View>

          <Animated.View style={{ opacity: searchAnim, transform: [{ translateY: searchAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
            <SearchBar value={librarySearch.query} onChangeText={librarySearch.setQuery} placeholder="Search playlists..." />
          </Animated.View>

          <Animated.View style={{ opacity: searchAnim, paddingHorizontal: 20, marginBottom: 12, flexDirection: 'row', gap: 10 }}>
            <View style={[styles.statBadge, { backgroundColor: `${accentColor}12` }]}>
              <Music color={accentColor} size={14} />
              <Text style={[styles.statText, { color: accentColor }]}>{playlists.reduce((sum, p) => sum + p.tracks.length, 0)} tracks
</Text>
            </View>
            <View style={[styles.statBadge, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
              <Folder color="rgba(255,255,255,0.4)" size={14} />
              <Text style={styles.statText}>{playlists.length} playlists</Text>
            </View>
          </Animated.View>

          {isCreatingPlaylist && (
            <MountReveal>
              <View style={styles.createBox}>
                <TextInput style={styles.createInput} placeholder="New Playlist Name..." placeholderTextColor="#555" value={newPlaylistName} onChangeText={setNewPlaylistName} autoFocus />
                <ScaleButton onPress={createPlaylist}>
                  <View style={[styles.createBtn, { backgroundColor: accentColor }]}><Text style={styles.createBtnText}>Create</Text></View>
                </ScaleButton>
              </View>
            </MountReveal>
          )}

          <Animated.View style={{ flex: 1, opacity: listAnim, transform: [{ translateY: listAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            {filteredPlaylists.length === 0 ? (
              <View style={styles.emptyBox}>
                <Music color="rgba(255,255,255,0.15)" size={48} />
                <Text style={styles.emptyText}>{librarySearch.debounced ? 'No playlists match your search' : 'No playlists yet. Tap + to create one.'}</Text>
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

          <View style={styles.header}>
            <ScaleButton onPress={() => { setActivePlaylistId(null); playlistSearch.setQuery(''); }}>
              <View style={styles.headerBtn}><ArrowLeft color="white" size={24} /></View>
            </ScaleButton>
            <Text style={styles.headerTitle} numberOfLines={1}>{activePlaylist?.name}</Text>
            <ScaleButton onPress={addMusicToPlaylist}>
              <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
                {isScanningFolder ? <ActivityIndicator color={accentColor} size="small" /> : <FolderOpen color={accentColor} size={22} />}
              </View>
            </ScaleButton>
          </View>

          <SearchBar value={playlistSearch.query} onChangeText={playlistSearch.setQuery} placeholder="Search tracks..." />

          {isScanningFolder && (
            <View style={styles.scanningBox}>
              <ActivityIndicator color={accentColor} size="small" />
              <Text style={styles.scanningText}>Scanning folder for audio...</Text>
            </View>
          )}

          {activePlaylist?.tracks.length === 0 ? (
            <View style={styles.emptyBox}>
              <FolderOpen color="rgba(255,255,255,0.15)" size={48} />
              <Text style={styles.emptyText}>Empty playlist. Tap the folder icon to add music.</Text>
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
  windowSize={5}
  maxToRenderPerBatch={8}
  updateCellsBatchingPeriod={50}
  initialNumToRender={10}
  removeClippedSubviews={true}
  getItemLayout={(_, index) => ({ length: 72, offset: 72 * index, index })} // 72 is TRACK_ROW_H
  renderItem={renderTrackItem}
/>
          )}
        </View>
      )}

      {globalTrack && (
        <MiniPlayer
          globalTrack={globalTrack}
          globalCachedArt={globalCachedArt}
          accentColor={accentColor}
          isPlaying={isPlaying}
          isAudioLoading={isAudioLoading}
          onTogglePlay={togglePlay}
          onOpenFullScreen={() => setIsFullScreen(true)}
        />
      )}

      <Modal visible={isFullScreen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsFullScreen(false)} statusBarTranslucent>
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
            <View style={styles.fullTopBar}>
              <ScaleButton onPress={() => setIsFullScreen(false)} activeScale={0.85}>
                <View style={styles.fullTopBtn}><ChevronDown color="white" size={28} /></View>
              </ScaleButton>
              <Text style={styles.nowPlayingLabel}>NOW PLAYING</Text>
              <View style={{ width: 40 }} />
            </View>



            <Tactile3DArtwork artUri={globalCachedArt} accentColor={accentColor} />

            <View style={styles.fullBottomSection}>
              <View style={styles.fullTrackInfoRow}>
                <View style={styles.fullTrackTexts}>
                  <Text style={styles.fullTitle} numberOfLines={1}>{globalTrack?.title || 'Unknown'}</Text>
                  <Text style={styles.fullArtist} numberOfLines={1}>{globalTrack?.artist || 'Unknown Artist'}</Text>
                </View>
                {isPlaying && <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />}
              </View>

              <CustomScrubber accentColor={accentColor} />

              <View style={styles.fullControls}>
                <ScaleButton onPress={toggleShuffle} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                  <Shuffle color={isShuffleActive ? accentColor : 'rgba(255,255,255,0.35)'} size={22} />
                </ScaleButton>
                <ScaleButton onPress={handlePrev} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                  <SkipBack color="white" size={36} fill="white" />
                </ScaleButton>
                
                <ScaleButton onPress={togglePlay} activeScale={0.88}>
                  <View style={styles.mainPlayWrap}>
                    {isPlaying && <Animated.View style={[styles.playGlowRing, { backgroundColor: accentColor, opacity: 0.15, transform: [{ scale: 1.05 }] }]} />}
                    <View style={[styles.mainPlayBtn, { backgroundColor: accentColor }]}>
                      {isAudioLoading ? <ActivityIndicator color="#fff" size="large" /> : isPlaying ? <Pause color="#fff" size={36} fill="#fff" /> : <Play color="#fff" size={36} fill="#fff" />}
                    </View>
                  </View>
                </ScaleButton>

                <ScaleButton onPress={handleNext} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                  <SkipForward color="white" size={36} fill="white" />
                </ScaleButton>
                <ScaleButton onPress={toggleRepeat} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                  <Repeat color={isRepeatActive ? accentColor : 'rgba(255,255,255,0.35)'} size={22} />
                </ScaleButton>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Fixed Floating Settings Modal ── */}
      <Modal visible={showSettings} animationType="fade" transparent onRequestClose={settingsSheet.close}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={settingsSheet.close} />
          <Animated.View style={[styles.bottomSheetContainer, { transform: [{ translateY: settingsSheet.translateY }] }]}>
            <GlassCard>
              <View style={styles.sheetContent}>
                <View style={styles.sheetHandle} />
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>PRODUCER DASHBOARD</Text>
                  <ScaleButton onPress={settingsSheet.close}><ChevronDown color="white" size={28} /></ScaleButton>
                </View>

                <View style={styles.settingCard}>
                  <View style={styles.settingLeft}>
                    <View style={[styles.settingIconBox, { backgroundColor: `${accentColor}22` }]}><Volume2 color={accentColor} size={18} /></View>
                    <View><Text style={styles.settingLabel}>Pause on Interruption</Text><Text style={styles.settingDesc}>Auto-pause for calls or other audio</Text></View>
                  </View>
                  <Switch trackColor={{ false: '#2a2a35', true: `${accentColor}60` }} thumbColor={pauseOnInterrupt ? accentColor : '#8e8e93'} onValueChange={() => setPauseOnInterrupt(v => !v)} value={pauseOnInterrupt} />
                </View>

                <View style={styles.settingCard}>
                  <View style={styles.settingLeft}>
                    <View style={[styles.settingIconBox, { backgroundColor: `${accentColor}22` }]}><Palette color={accentColor} size={18} /></View>
                    <View><Text style={styles.settingLabel}>Accent Color</Text><Text style={styles.settingDesc}>Re-theme the entire app</Text></View>
                  </View>
                </View>
               <ScrollView
  horizontal
  showsHorizontalScrollIndicator={false}
  contentContainerStyle={styles.swatchGrid}
  style={styles.swatchScroller}
>
  {ACCENT_PALETTE.map(swatch => (
    <ScaleButton key={swatch.color} onPress={() => setAccentColor(swatch.color)} activeScale={0.82}>
      <View style={[styles.swatch, { backgroundColor: swatch.color }, accentColor === swatch.color && styles.swatchActive]}>
        {accentColor === swatch.color && <View style={styles.swatchDot} />}
      </View>
    </ScaleButton>
  ))}
</ScrollView>
<View style={styles.settingCard}>
              <View style={[styles.settingLeft, { flex: 1, paddingRight: 15 }]}>
                <View style={[styles.settingIconBox, { backgroundColor: `${accentColor}22` }]}>
                  <Volume2 color={accentColor} size={18} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.settingLabel} numberOfLines={1}>Pause on Interruption</Text>
                  <Text style={styles.settingDesc} numberOfLines={2}>Auto-pause for calls or other audio</Text>
                </View>
              </View>
              <Switch 
                trackColor={{ false: '#2a2a35', true: `${accentColor}60` }} 
                thumbColor={pauseOnInterrupt ? accentColor : '#8e8e93'} 
                onValueChange={() => setPauseOnInterrupt(v => !v)} 
                value={pauseOnInterrupt} 
              />
            </View>

                <Text style={styles.versionText}>VP Player Build 2.0.0</Text>
              </View>
            </GlassCard>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Fixed Floating Credits Modal ── */}
      <Modal visible={showCredits} animationType="fade" transparent onRequestClose={creditsSheet.close}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={creditsSheet.close} />
          <Animated.View style={[styles.bottomSheetContainer, { transform: [{ translateY: creditsSheet.translateY }] }]}>
            <GlassCard>
              <View style={styles.sheetContent}>
                <View style={styles.sheetHandle} />
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>DEVELOPER</Text>
                  <ScaleButton onPress={creditsSheet.close}><ChevronDown color="white" size={28} /></ScaleButton>
                </View>

                <View style={styles.creditsProfile}>
                  <View style={[styles.creditsAvatar, { backgroundColor: `${accentColor}25`, borderColor: `${accentColor}40` }]}><Text style={[styles.creditsAvatarText, { color: accentColor }]}>V</Text></View>
                  <Text style={styles.creditsName}>Veer Madan</Text>
                  <Text style={[styles.creditsAlias, { color: accentColor }]}>VeeRM / VePlexity</Text>
                </View>

                <View style={styles.linksList}>
                  {[{ label: 'veermadan.dev', url: 'https://veermadan.dev' }, { label: 'instagram/veermxdan', url: 'https://instagram.com/veermxdan' }, { label: 'youtube/@veplexity', url: 'https://youtube.com/@veplexity' }].map(link => (
                    <ScaleButton key={link.url} onPress={() => Linking.openURL(link.url)}>
                      <View style={styles.linkCard}><Text style={styles.linkLabel}>{link.label}</Text><ExternalLink color={accentColor} size={16} /></View>
                    </ScaleButton>
                  ))}
                </View>
                <Text style={styles.versionText}>VP Player Build 2.0.0</Text>
              </View>
            </GlassCard>
          </Animated.View>
        </View>
      </Modal>

      <ContextMenu menu={activeMenu} onClose={() => setActiveMenu(null)} onAction={executeMenuAction} />
{/* Intro temporarily disabled while debugging black screen 

      {introMounted && (
        <Animated.View style={[styles.introOverlay, { opacity: introOverlayOpacity }]} pointerEvents={showIntro ? 'auto' : 'none'}>
          <Animated.View style={{ opacity: logoOpacity, transform: [{ scale: logoScale }] }}>
            <Image source={require('./intro.gif')} style={styles.introGif} resizeMode="contain" />
          </Animated.View>
          <Animated.View style={{ opacity: vpOpacity, transform: [{ scale: vpScale }], alignItems: 'center', marginTop: 24 }}>
            <Text style={styles.introVP}>VP</Text>
            <Animated.View style={[styles.introLine, { transform: [{ scaleX: accentLineScale }] }]} />
            <Animated.View style={{ opacity: playerTextOpacity, transform: [{ translateY: playerTextTranslateY }] }}>
              <Text style={styles.introPlayer}>PLAYER</Text>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      )}*/}
      {scanOverlayVisible && (
  <View style={styles.scanOverlay}>
    <BlurView
      style={StyleSheet.absoluteFill}
      blurType="dark"
      blurAmount={20}
      reducedTransparencyFallbackColor="#06070b"
    />
    <View style={styles.scanOverlayTint} />

    <View style={styles.scanCard}>
      <ActivityIndicator color={accentColor} size="large" />
      <Text style={styles.scanTitle}>Scanning your music</Text>
      <Text style={styles.scanText}>{scanStatusText || 'Preparing files...'}</Text>
    </View>
  </View>
)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030305', paddingTop: STATUSBAR_HEIGHT },
  mainView: { flex: 1, backgroundColor: '#030305' },
  glassCard: { borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },

  introOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  introGif: { width: width * 0.68, height: width * 0.68 },
  introVP: { color: '#fff', fontSize: 52, fontWeight: '900', letterSpacing: 6 },
  introLine: { width: 88, height: 2.5, borderRadius: 2, backgroundColor: '#fa243c', marginTop: 10, marginBottom: 12 },
  introPlayer: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '700', letterSpacing: 8 },

  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10, alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 30, fontWeight: '800', flex: 1, marginLeft: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },

  searchBar: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', marginHorizontal: 20, marginBottom: 14, borderRadius: 14, alignItems: 'center', paddingHorizontal: 14, height: 48, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  searchInput: { flex: 1, color: '#fff', fontSize: 15, paddingVertical: 0, marginLeft: 10 },
  searchClearBtn: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },

  statBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600' },

  createBox: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16, gap: 10 },
  createInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff', padding: 16, borderRadius: 14, fontSize: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  createBtn: {
  justifyContent: 'center',
  alignItems: 'center',
  minWidth: 112,
  height: 56,
  paddingHorizontal: 24,
  borderRadius: 16,
},  createBtnText: {
  color: '#fff',
  fontWeight: '800',
  fontSize: 16,
  letterSpacing: 0.2,
},
  listContainer: { paddingHorizontal: 16, paddingBottom: 140, paddingTop: 4 },
  emptyBox: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyText: { color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 16, fontSize: 14, lineHeight: 20 },

  playlistCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 18, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  playlistCover: { width: 58, height: 58, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)' },
  playlistCoverEmpty: { width: 58, height: 58, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  playlistInfo: { flex: 1, marginLeft: 14, justifyContent: 'center' },
  playlistName: { color: '#fff', fontSize: 17, fontWeight: '700' },
  playlistMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  playlistMeta: { color: 'rgba(255,255,255,0.4)', fontSize: 13 },
  playlistMenuBtn: { paddingLeft: 8, paddingVertical: 10 },

  trackRow: { flexDirection: 'row', padding: 12, borderRadius: 14, marginBottom: 6, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.02)' },
  trackArtBox: { width: 50, height: 50, marginRight: 14, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  trackArtImg: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  trackListArtPlaceholder: { width: '100%', height: '100%', backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  trackInfoBox: { flex: 1, paddingRight: 8 },
  trackTitle: { color: '#fff', fontSize: 15, fontWeight: '600', marginBottom: 3 },
  trackArtist: { color: 'rgba(255,255,255,0.4)', fontSize: 13 },
  trackMenuBtn: { paddingLeft: 8, paddingVertical: 10 },
  playingBadge: { position: 'absolute', bottom: 4, right: 4, width: 22, height: 16, borderRadius: 6, justifyContent: 'center', alignItems: 'center', flexDirection: 'row' },

  visContainer: { flexDirection: 'row', alignItems: 'flex-end', gap: 2.5, height: 16 },
  visBar: { borderRadius: 2, width: 3, height: 16, backgroundColor: '#fa243c' },

  miniPlayer: { position: 'absolute', bottom: 20, left: 14, right: 14, borderRadius: 22, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, elevation: 10, zIndex: 50, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  miniPlayerContent: { padding: 12, flexDirection: 'row', alignItems: 'center' },
  miniPlayerAccentLine: { position: 'absolute', top: 0, left: 20, right: 20, height: 2, borderRadius: 1, opacity: 0.6 },
  miniArtBox: { position: 'relative' },
  miniArtImg: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  miniPlayingDot: { position: 'absolute', top: -2, right: 8, width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: '#030305' },
  miniTextBox: { flex: 1, justifyContent: 'center' },
  miniTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  miniArtist: { color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 2 },
  miniPlayBtn: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },

  fullScreenContainer: { flex: 1, backgroundColor: '#000' },
  fullScreenContent: { flex: 1, paddingHorizontal: 24, paddingTop: STATUSBAR_HEIGHT + 12, paddingBottom: 36 },
  fullTopBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  fullTopBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' },
  nowPlayingLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '800', letterSpacing: 3 },

  artworkWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 10 },
  artworkImg: { borderRadius: 24, overflow: 'hidden' },
  artworkShadow: { position: 'absolute', borderRadius: 24, opacity: 0.5 },

  fullBottomSection: { flex: 0, justifyContent: 'flex-end' },
  fullTrackInfoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  fullTrackTexts: { flex: 1, paddingRight: 16 },
  fullTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  fullArtist: { color: 'rgba(255,255,255,0.65)', fontSize: 15, fontWeight: '500' },

  fullControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, marginTop: 8 },
  mainPlayWrap: { justifyContent: 'center', alignItems: 'center' },
  playGlowRing: { position: 'absolute', width: 88, height: 88, borderRadius: 44 },
  mainPlayBtn: { width: 76, height: 76, borderRadius: 38, justifyContent: 'center', alignItems: 'center' },

  scrubberBox: { marginBottom: 16 },
  scrubberTrackHit: { height: 36, justifyContent: 'center' },
  scrubberTrackBg: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', width: '100%', overflow: 'hidden' },
  scrubberTrackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  scrubberTrackGlow: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, opacity: 0.25 },
  scrubberThumb: { position: 'absolute', width: 15, height: 15, borderRadius: 8, backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#fa243c', top: 10.5, marginLeft: -7.5, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 4, elevation: 5 },
  scrubberTimes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingHorizontal: 4 },
  scrubberTime: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },

  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  bottomSheetContainer: { marginHorizontal: 16, marginBottom: 24, borderRadius: 28, overflow: 'hidden' },
  sheetContent: { padding: 24, paddingBottom: 32 },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', alignSelf: 'center', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sheetTitle: { color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: '800', letterSpacing: 3 },

  settingCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  settingLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  settingIconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  settingLabel: { color: '#fff', fontSize: 16, fontWeight: '600' },
  settingDesc: { color: 'rgba(255,255,255,0.4)', fontSize: 13, marginTop: 2 },
  swatchGrid: { flexDirection: 'row', gap: 12, marginTop: 4, marginBottom: 14, paddingHorizontal: 2 },
  swatch: {
  width: 40,
  height: 40,
  borderRadius: 20,
  borderWidth: 2,
  borderColor: 'transparent',
  justifyContent: 'center',
  alignItems: 'center',
},
  swatchActive: { borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6 },
  swatchDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  purgeBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  purgeText: { fontWeight: '700', marginLeft: 6, fontSize: 13 },
  versionText: { color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 20, fontSize: 11, letterSpacing: 2 },

  creditsProfile: { alignItems: 'center', marginBottom: 24 },
  creditsAvatar: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 14, borderWidth: 2 },
  creditsAvatarText: { fontSize: 28, fontWeight: '800' },
  creditsName: { color: '#fff', fontSize: 26, fontWeight: '900' },
  creditsAlias: { fontSize: 15, fontWeight: '600', marginTop: 4, letterSpacing: 0.5 },
  linksList: { gap: 10 },
  linkCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.05)', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  linkLabel: { color: '#fff', fontSize: 15, fontWeight: '600' },

  contextMenu: { position: 'absolute', width: 190, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingVertical: 10, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, elevation: 10 },
  contextTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '700', paddingHorizontal: 16, paddingBottom: 8 },
  contextDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginHorizontal: 12 },
  contextAction: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 10 },
  contextActionText: { fontSize: 14, fontWeight: '600' },

  scanningBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 10 },
  scanningText: { color: 'rgba(255,255,255,0.5)', fontSize: 13 },
swatchScroller: {
  marginTop: 4,
  marginBottom: 14,
},
scanOverlay: {
  ...StyleSheet.absoluteFillObject,
  zIndex: 9999,
  justifyContent: 'center',
  alignItems: 'center',
},
scanOverlayTint: {
  ...StyleSheet.absoluteFillObject,
  backgroundColor: 'rgba(3,3,8,0.52)',
},
scanCard: {
  width: '82%',
  maxWidth: 340,
  borderRadius: 24,
  paddingVertical: 26,
  paddingHorizontal: 22,
  backgroundColor: 'rgba(10,10,16,0.88)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.08)',
  alignItems: 'center',
},
scanTitle: {
  color: '#fff',
  fontSize: 18,
  fontWeight: '800',
  marginTop: 16,
},
scanText: {
  color: 'rgba(255,255,255,0.62)',
  fontSize: 13,
  marginTop: 8,
  textAlign: 'center',
},
});