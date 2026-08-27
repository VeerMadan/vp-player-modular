import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import TrackPlayer, {
  State, usePlaybackState, Capability,
  AppKilledPlaybackBehavior, Event, useTrackPlayerEvents, RepeatMode,
} from 'react-native-track-player';

import { useTheme } from './ThemeContext';
import { useLibrary, Track } from './LibraryContext';
import { extractMetadata } from '../services/media/artworkExtractor';
import { prioritizeExtraction, markAsExtracted } from '../services/media/queueService';
import { getArtworkUri } from '../utils/getArtworkUri';

type AudioPlayerContextType = {
  isPlayerReady: boolean;
  globalTrack: Track | null;
  globalCachedArt: string | null;
  livePlayerQueue: Track[];
  isPlaying: boolean;
  isAudioLoading: boolean;
  isShuffleActive: boolean;
  repeatModeIndex: number; // 0 = Off, 1 = All, 2 = One
  isFullScreen: boolean;
  setIsFullScreen: (val: boolean) => void;
  showQueuePanel: boolean;
  setShowQueuePanel: (val: boolean | ((prev: boolean) => boolean)) => void;
  loadAndPlayTrack: (playlistTracks: Track[], index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  handleNext: () => Promise<void>;
  handlePrev: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  toggleRepeat: () => Promise<void>;
  handleMoveQueueTrack: (fromIndex: number, toIndex: number) => Promise<void>;
  handleRemoveQueueTrack: (index: number) => Promise<void>;
  playDirectTrack: (track: Track) => Promise<void>;
  setGlobalTrack: (track: Track | null) => void;
};

const AudioPlayerContext = createContext<AudioPlayerContextType | null>(null);

export const AudioPlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pauseOnInterrupt } = useTheme();
  const { artworkCache, setArtworkCache } = useLibrary();

  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [globalTrack, setGlobalTrack] = useState<Track | null>(null);
  const [livePlayerQueue, setLivePlayerQueue] = useState<Track[]>([]);
  const [originalOrder, setOriginalOrder] = useState<Track[]>([]);
  const [isShuffleActive, setIsShuffleActive] = useState(false);
  const [repeatModeIndex, setRepeatModeIndex] = useState<number>(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showQueuePanel, setShowQueuePanel] = useState(false);

  const playbackState = usePlaybackState();
  const isPlaying = playbackState.state === State.Playing;
  const isAudioLoading = playbackState.state === State.Buffering || playbackState.state === State.Connecting;

  const globalCachedArt = useMemo(() => {
    return globalTrack ? getArtworkUri(globalTrack, artworkCache) : null;
  }, [globalTrack, artworkCache]);

  // 1. TrackPlayer Lifecycle Setup
  useEffect(() => {
    const setup = async () => {
      try {
        await TrackPlayer.setupPlayer();
        await TrackPlayer.updateOptions({
          android: {
            alwaysPauseOnInterruption: pauseOnInterrupt,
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
          notificationCapabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.SkipToPrevious,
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

  // Update TrackPlayer options when pauseOnInterrupt changes
  useEffect(() => {
    if (!isPlayerReady) return;
    TrackPlayer.updateOptions({
      android: {
        alwaysPauseOnInterruption: pauseOnInterrupt,
        appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
      },
    }).catch(() => {});
  }, [pauseOnInterrupt, isPlayerReady]);

  // 2. Call Interruption & Audio Focus Handler (Event.RemoteDuck)
  const wasPlayingBeforeDuck = useRef(false);

  useTrackPlayerEvents([Event.RemoteDuck], async (event) => {
    if (event.paused) {
      // Record the state before ducking to avoid stale closures
      const currentState = await TrackPlayer.getState();
      wasPlayingBeforeDuck.current = currentState === State.Playing;
      await TrackPlayer.pause();
    } else if (event.permanent) {
      await TrackPlayer.stop();
    } else {
      // Only resume if we were actually playing before the interruption!
      if (pauseOnInterrupt && wasPlayingBeforeDuck.current) {
        await TrackPlayer.play();
      }
    }
  });

  // 3. Active Track Changed & High-Res Notification Sync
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

  // 4. Playback Actions
  const loadAndPlayTrack = useCallback(async (playlistTracks: Track[], index: number) => {
    if (playlistTracks.length === 0) return;
    const safeIndex = Math.max(0, Math.min(index, playlistTracks.length - 1));

    const normalizedTracks = playlistTracks.map(t => {
      let u = t.url;
      if (!u.startsWith('http') && !u.startsWith('file://') && !u.startsWith('content://')) {
        u = `file://${u}`;
      }
      return {
        ...t,
        url: u,
        id: t.id || u,
        title: t.title || 'Unknown',
        artist: t.artist || 'Unknown Artist',
        artwork: getArtworkUri(t, artworkCache) || t.artwork || undefined,
      };
    });

    const targetTrack = normalizedTracks[safeIndex];
    setGlobalTrack(targetTrack);
    setLivePlayerQueue(normalizedTracks);

    try {
      if (!isPlayerReady) {
        await TrackPlayer.setupPlayer().catch(() => {});
        setIsPlayerReady(true);
      }

      await TrackPlayer.reset();
      await TrackPlayer.add(normalizedTracks as any);
      await TrackPlayer.skip(safeIndex);
      await TrackPlayer.play();

      setOriginalOrder(normalizedTracks);
    } catch (err) {
      console.warn('TrackPlayer play error, retrying single track:', err);
      try {
        await TrackPlayer.reset();
        await TrackPlayer.add([targetTrack as any]);
        await TrackPlayer.play();
      } catch (e2) {
        console.warn('Single track play failed:', e2);
      }
    }

    setIsShuffleActive(false);
  }, [isPlayerReady, artworkCache]);

  const playDirectTrack = useCallback(async (track: Track) => {
    let u = track.url;
    if (!u.startsWith('http') && !u.startsWith('file://') && !u.startsWith('content://')) {
      u = `file://${u}`;
    }
    const normalized: Track = {
      ...track,
      url: u,
      id: track.id || u,
      title: track.title || 'Unknown',
      artist: track.artist || 'Unknown Artist',
      artwork: getArtworkUri(track, artworkCache) || track.artwork || undefined,
    };

    setGlobalTrack(normalized);
    setLivePlayerQueue([normalized]);

    try {
      if (!isPlayerReady) {
        await TrackPlayer.setupPlayer().catch(() => {});
        setIsPlayerReady(true);
      }
      await TrackPlayer.reset();
      await TrackPlayer.add([normalized as any]);
      await TrackPlayer.play();
    } catch (err) {
      console.warn('Direct track play error:', err);
    }
  }, [isPlayerReady, artworkCache]);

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

  // 5. Shuffle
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

  // 6. Repeat Modes (Off -> Queue -> Track)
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

  // 7. Queue Operations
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

  return (
    <AudioPlayerContext.Provider
      value={{
        isPlayerReady,
        globalTrack,
        globalCachedArt,
        livePlayerQueue,
        isPlaying,
        isAudioLoading,
        isShuffleActive,
        repeatModeIndex,
        isFullScreen,
        setIsFullScreen,
        showQueuePanel,
        setShowQueuePanel,
        loadAndPlayTrack,
        togglePlay,
        handleNext,
        handlePrev,
        toggleShuffle,
        toggleRepeat,
        handleMoveQueueTrack,
        handleRemoveQueueTrack,
        playDirectTrack,
        setGlobalTrack,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = (): AudioPlayerContextType => {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return context;
};
