import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  StyleSheet, View, Dimensions, BackHandler, StatusBar,
  Linking, Image, Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { BlurView } from '@react-native-community/blur';

import { Buffer } from 'buffer';
if (typeof global.Buffer === 'undefined') { global.Buffer = Buffer; }

// Context Providers
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LibraryProvider, useLibrary, Track } from './src/context/LibraryContext';
import { AudioPlayerProvider, useAudioPlayer } from './src/context/AudioPlayerContext';

// Screens
import { LibraryScreen } from './src/screens/LibraryScreen';
import { PlaylistScreen } from './src/screens/PlaylistScreen';
import { FullPlayerModal } from './src/screens/FullPlayerModal';

// Modals & Overlays
import { MiniPlayer } from './src/components/player/MiniPlayer';
import { IntroOverlay } from './src/components/intro/IntroOverlay';
import { SettingsSheet } from './src/components/sheets/SettingsSheet';
import { CreditsSheet } from './src/components/sheets/CreditsSheet';
import { AddActionModal } from './src/components/sheets/AddActionModal';
import { YouTubeDownloaderModal } from './src/components/sheets/YouTubeDownloaderModal';
import { CreatePlaylistModal } from './src/components/sheets/CreatePlaylistModal';
import { SongInfoModal } from './src/components/sheets/SongInfoModal';
import { PlaylistPickerModal } from './src/components/sheets/PlaylistPickerModal';
import { ContextMenu } from './src/components/sheets/ContextMenu';
import { QuickPlayPopup } from './src/components/player/QuickPlayPopup';

import { extractMetadata } from './src/services/media/artworkExtractor';
import { cleanTrackFilename } from './src/utils/byteParsers';
import { getArtworkUri } from './src/utils/getArtworkUri';

const { width, height } = Dimensions.get('window');

type MenuData =
  | { type: 'playlist'; playlistId: string; title: string; x: number; y: number }
  | { type: 'track'; playlistId: string; trackUrl: string; title: string; x: number; y: number; track?: Track }
  | null;

// Strict Audio URI Validation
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

const MainAppNavigator = memo(() => {
  const {
    accentColor,
    setAccentColor,
    pauseOnInterrupt,
    setPauseOnInterrupt,
    cacheSizeMB,
    clearArtworkCache,
    showIntro,
    setShowIntro,
  } = useTheme();

  const {
    playlists,
    activePlaylistId,
    setActivePlaylistId,
    artworkCache,
    updateArtworkEntry,
    scanEntireStorageForLocalFiles,
    pickPlaylistCover,
    deletePlaylist,
    removeTrack,
    addTrackToPlaylistById,
    createPlaylistAndAddTrack,
    createPlaylist,
  } = useLibrary();

  const {
    globalTrack,
    globalCachedArt,
    isPlaying,
    isAudioLoading,
    isFullScreen,
    setIsFullScreen,
    showQueuePanel,
    setShowQueuePanel,
    togglePlay,
    playDirectTrack,
    setGlobalTrack,
  } = useAudioPlayer();

  // Overlay Modal States
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [showAddAction, setShowAddAction] = useState(false);
  const [showCreatePlaylist, setShowCreatePlaylist] = useState(false);
  const [showYouTubeDownloader, setShowYouTubeDownloader] = useState(false);
  const [showSongInfo, setShowSongInfo] = useState(false);
  const [selectedSongInfo, setSelectedSongInfo] = useState<Track | null>(null);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [trackForPlaylistPicker, setTrackForPlaylistPicker] = useState<Track | null>(null);
  const [activeMenu, setActiveMenu] = useState<MenuData>(null);

  // Standalone Floating Mode for External Files
  const [showQuickPlay, setShowQuickPlay] = useState(false);
  const [quickPlayTrack, setQuickPlayTrack] = useState<Track | null>(null);
  const [isStandaloneFloatingMode, setIsStandaloneFloatingMode] = useState(false);

  // External Intent Handler
  const handleExternalAudioUri = useCallback(async (uri: string) => {
    if (!isAudioUri(uri)) return;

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
        updateArtworkEntry(uri, meta.coverUri);
      }

      setQuickPlayTrack(track);
      setIsStandaloneFloatingMode(true);
      setShowQuickPlay(true);
      setShowIntro(false);

      await playDirectTrack(track);
    } catch (err) {
      console.warn('Failed to play external audio:', err);
    }
  }, [updateArtworkEntry, playDirectTrack, setShowIntro]);

  useEffect(() => {
    Linking.getInitialURL().then(url => {
      if (url && isAudioUri(url)) handleExternalAudioUri(url);
    });
    const sub = Linking.addEventListener('url', event => {
      if (event.url && isAudioUri(event.url)) handleExternalAudioUri(event.url);
    });
    return () => sub.remove();
  }, [handleExternalAudioUri]);

  // Hardware Back Handler
  useEffect(() => {
    const onBackPress = () => {
      if (showSongInfo) { setShowSongInfo(false); return true; }
      if (showPlaylistPicker) { setShowPlaylistPicker(false); return true; }
      if (showYouTubeDownloader) { setShowYouTubeDownloader(false); return true; }
      if (showCreatePlaylist) { setShowCreatePlaylist(false); return true; }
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
    setActivePlaylistId, setIsFullScreen, setShowQueuePanel
  ]);

  // Context Menu Actions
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

    if (activeMenu.type === 'track' && activeMenu.track) {
      const track = activeMenu.track;
      if (action === 'play_now') {
        playDirectTrack(track);
      } else if (action === 'song_info') {
        setSelectedSongInfo(track);
        setShowSongInfo(true);
      } else if (action === 'add_to_playlist') {
        setTrackForPlaylistPicker(track);
        setShowPlaylistPicker(true);
      } else if (action === 'remove_track') {
        removeTrack(activeMenu.playlistId, activeMenu.trackUrl);
        if (globalTrack?.url === activeMenu.trackUrl) {
          setGlobalTrack(null);
        }
      }
    } else if (activeMenu.type === 'playlist') {
      if (action === 'change_cover') {
        pickPlaylistCover(activeMenu.playlistId);
      } else if (action === 'delete_playlist') {
        deletePlaylist(activeMenu.playlistId);
      }
    }

    setActiveMenu(null);
  }, [activeMenu, playDirectTrack, removeTrack, globalTrack, setGlobalTrack, pickPlaylistCover, deletePlaylist]);

  // YouTube Download Completion
  const handleYouTubeDownloadComplete = useCallback(async (track: {
    url: string;
    title: string;
    artist: string;
    id: string;
    artwork?: string;
  }) => {
    if (track.artwork) {
      updateArtworkEntry(track.url, track.artwork);
    }
    addTrackToPlaylistById('vp_downloads', track as Track);
    playDirectTrack(track as Track);
  }, [updateArtworkEntry, addTrackToPlaylistById, playDirectTrack]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Standalone Floating Quick Player (External Audio) */}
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
          {/* Ambient Stylized Backdrop */}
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

          {/* Cinematic GTA VI Vice City Intro */}
          <IntroOverlay
            visible={showIntro}
            onFinish={() => setShowIntro(false)}
            accentColor={accentColor}
          />

          {/* Screen Routing */}
          {!activePlaylistId ? (
            <LibraryScreen
              onOpenAddAction={() => setShowAddAction(true)}
              onOpenSettings={() => setShowSettings(true)}
              onOpenCredits={() => setShowCredits(true)}
              onOpenPlaylistMenu={openPlaylistMenu}
            />
          ) : (
            <PlaylistScreen
              onOpenYouTubeDownloader={() => setShowYouTubeDownloader(true)}
              onOpenTrackMenu={openTrackMenu}
            />
          )}

          {/* Mini Player */}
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

          {/* Fullscreen Player Modal */}
          <FullPlayerModal onOpenTrackMenu={openTrackMenu} />

          {/* Add Action Modal (+ button) */}
          <AddActionModal
            visible={showAddAction}
            accentColor={accentColor}
            onClose={() => setShowAddAction(false)}
            onCreatePlaylist={() => {
              setShowAddAction(false);
              setShowCreatePlaylist(true);
            }}
            onDownloadYouTube={() => {
              setShowAddAction(false);
              setShowYouTubeDownloader(true);
            }}
          />

          {/* Create Playlist Modal */}
          <CreatePlaylistModal
            visible={showCreatePlaylist}
            accentColor={accentColor}
            onClose={() => setShowCreatePlaylist(false)}
            onCreate={(name) => {
              const newId = createPlaylist(name);
              if (newId) {
                setActivePlaylistId(newId);
              }
            }}
          />

          {/* YouTube Downloader Modal with CLI Runner */}
          <YouTubeDownloaderModal
            visible={showYouTubeDownloader}
            accentColor={accentColor}
            onClose={() => setShowYouTubeDownloader(false)}
            onDownloadComplete={handleYouTubeDownloadComplete}
          />

          {/* Quick Play Popup (In-App) */}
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

          {/* Song Info Modal */}
          <SongInfoModal
            visible={showSongInfo}
            track={selectedSongInfo}
            artUri={selectedSongInfo ? getArtworkUri(selectedSongInfo, artworkCache) : null}
            accentColor={accentColor}
            onClose={() => setShowSongInfo(false)}
          />

          {/* Playlist Picker Modal */}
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

          {/* Spotify-Style Left-Side Sliding Settings Sidebar */}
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

          {/* Draggable Developer Credits Sheet */}
          <CreditsSheet
            visible={showCredits}
            accentColor={accentColor}
            onClose={() => setShowCredits(false)}
          />

          {/* Context Menu */}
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
});

export default function App() {
  return (
    <ThemeProvider>
      <LibraryProvider>
        <AudioPlayerProvider>
          <MainAppNavigator />
        </AudioPlayerProvider>
      </LibraryProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#030305',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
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
});
