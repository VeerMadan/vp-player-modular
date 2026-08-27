import React, { memo } from 'react';
import {
  Modal, StyleSheet, Text, View, Image, ActivityIndicator,
  Dimensions, StatusBar, Platform,
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import LinearGradient from 'react-native-linear-gradient';
import {
  ChevronDown, MoreVertical, Play, Pause, SkipForward, SkipBack,
  Shuffle, Repeat, Repeat1, ListMusic
} from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { useLibrary, Track } from '../context/LibraryContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { ScaleButton } from '../components/common/ScaleButton';
import { Tactile3DArtwork } from '../components/player/TactileArtwork';
import { AudioVisualizer } from '../components/player/AudioVisualizer';
import { CustomScrubber } from '../components/player/CustomScrubber';
import { QueuePanel } from '../components/player/QueuePanel';

const { width } = Dimensions.get('window');
const STATUSBAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0;

type FullPlayerModalProps = {
  onOpenTrackMenu: (evt: any, track: Track) => void;
};

const FullPlayerModalComponent = ({ onOpenTrackMenu }: FullPlayerModalProps) => {
  const { accentColor } = useTheme();
  const { artworkCache } = useLibrary();
  const {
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
    togglePlay,
    handleNext,
    handlePrev,
    toggleShuffle,
    toggleRepeat,
    handleMoveQueueTrack,
    handleRemoveQueueTrack,
    loadAndPlayTrack,
  } = useAudioPlayer();

  if (!globalTrack) return null;

  return (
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
      <View style={styles.container}>
        {/* Dynamic Blurred Backdrop */}
        <View style={StyleSheet.absoluteFill}>
          {globalCachedArt ? (
            <Image
              source={{ uri: globalCachedArt }}
              style={StyleSheet.absoluteFill}
              blurRadius={60}
              resizeMode="cover"
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: accentColor }]} />
          )}
          <BlurView
            style={StyleSheet.absoluteFill}
            blurType="dark"
            blurAmount={50}
            reducedTransparencyFallbackColor="#121216"
          />
          <LinearGradient
            colors={['rgba(8,8,14,0.35)', '#050508']}
            style={StyleSheet.absoluteFill}
          />
          {globalCachedArt && (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: accentColor, opacity: 0.08 }]} />
          )}
        </View>

        <View style={styles.content}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <ScaleButton
              onPress={() => {
                setShowQueuePanel(false);
                setIsFullScreen(false);
              }}
              activeScale={0.85}
            >
              <View style={styles.topBtn}>
                <ChevronDown color="white" size={28} />
              </View>
            </ScaleButton>
            <Text style={styles.nowPlayingLabel}>NOW PLAYING</Text>
            <ScaleButton
              onPress={() => onOpenTrackMenu({ nativeEvent: { pageX: width - 30, pageY: 60 } }, globalTrack)}
            >
              <View style={styles.topBtn}>
                <MoreVertical color="white" size={20} />
              </View>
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

          {/* Bottom Section: Info, Scrubber & Controls */}
          <View style={styles.bottomSection}>
            <View style={styles.trackInfoRow}>
              <View style={styles.trackTexts}>
                <Text style={styles.trackTitle} numberOfLines={1}>
                  {globalTrack.title || 'Unknown'}
                </Text>
                <Text style={styles.trackArtist} numberOfLines={1}>
                  {globalTrack.artist || 'Unknown Artist'}
                </Text>
              </View>
              <View style={styles.trackInfoRight}>
                {isPlaying && <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />}
                <ScaleButton onPress={() => setShowQueuePanel(true)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                  <View style={styles.queueBtn}>
                    <ListMusic color="rgba(255,255,255,0.7)" size={24} />
                  </View>
                </ScaleButton>
              </View>
            </View>

            {/* Custom Scrubber */}
            <CustomScrubber accentColor={accentColor} />

            {/* Symmetrical 5-Button Transport Controls (Perfectly Centered) */}
            <View style={styles.controlsBar}>
              <ScaleButton onPress={toggleShuffle} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.controlIconWrap}>
                  <Shuffle color={isShuffleActive ? accentColor : 'rgba(255,255,255,0.4)'} size={28} />
                </View>
              </ScaleButton>

              <ScaleButton onPress={handlePrev} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.controlIconWrap}>
                  <SkipBack color="white" size={40} fill="white" />
                </View>
              </ScaleButton>

              <ScaleButton onPress={togglePlay} activeScale={0.88}>
                <View style={styles.mainPlayWrap}>
                  {isPlaying && <View style={[styles.playGlowRing, { backgroundColor: accentColor }]} />}
                  <View style={[styles.mainPlayBtn, { backgroundColor: accentColor }]}>
                    {isAudioLoading ? (
                      <ActivityIndicator color="#fff" size="large" />
                    ) : isPlaying ? (
                      <Pause color="#fff" size={42} fill="#fff" />
                    ) : (
                      <Play color="#fff" size={42} fill="#fff" style={{ marginLeft: 6 }} />
                    )}
                  </View>
                </View>
              </ScaleButton>

              <ScaleButton onPress={handleNext} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.controlIconWrap}>
                  <SkipForward color="white" size={40} fill="white" />
                </View>
              </ScaleButton>

              <ScaleButton onPress={toggleRepeat} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                <View style={styles.controlIconWrap}>
                  {repeatModeIndex === 2 ? (
                    <Repeat1 color={accentColor} size={28} />
                  ) : (
                    <Repeat color={repeatModeIndex === 1 ? accentColor : 'rgba(255,255,255,0.4)'} size={28} />
                  )}
                </View>
              </ScaleButton>
            </View>
          </View>
        </View>

        {/* Draggable Queue Panel */}
        <QueuePanel
          visible={showQueuePanel}
          onClose={() => setShowQueuePanel(false)}
          queue={livePlayerQueue}
          currentTrack={globalTrack}
          isPlaying={isPlaying}
          accentColor={accentColor}
          artworkCache={artworkCache}
          onTrackSelect={(idx) => {
            loadAndPlayTrack(livePlayerQueue, idx);
          }}
          onMoveTrack={handleMoveQueueTrack}
          onRemoveTrack={handleRemoveQueueTrack}
        />
      </View>
    </Modal>
  );
};

export const FullPlayerModal = memo(FullPlayerModalComponent);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: STATUSBAR_HEIGHT + 8,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nowPlayingLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
  },
  bottomSection: {
    justifyContent: 'flex-end',
  },
  trackInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  trackInfoRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  queueBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackTexts: {
    flex: 1,
    paddingRight: 14,
  },
  trackTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 6,
  },
  controlsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 8,
  },
  controlIconWrap: {
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainPlayWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 12,
  },
  playGlowRing: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    opacity: 0.15,
  },
  mainPlayBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
});
