import React, { memo } from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import LinearGradient from 'react-native-linear-gradient';
import { Music, Pause, Play } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';
import { MountReveal } from '../common/MountReveal';
import { usePlayGlow } from '../../hooks/usePlayGlow';

type MiniPlayerProps = {
  globalTrack: any;
  globalCachedArt?: string | null;
  accentColor: string;
  isPlaying: boolean;
  isAudioLoading: boolean;
  onTogglePlay: () => void;
  onOpenFullScreen: () => void;
};

const MiniPlayerComponent = ({
  globalTrack,
  globalCachedArt,
  accentColor,
  isPlaying,
  isAudioLoading,
  onTogglePlay,
  onOpenFullScreen,
}: MiniPlayerProps) => {
  const playGlow = usePlayGlow(isPlaying);
  const glowOpacity = playGlow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.2] });
  const glowScale = playGlow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });

  return (
    <MountReveal>
      <Pressable style={styles.miniPlayer} onPress={onOpenFullScreen}>
        <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={35} reducedTransparencyFallbackColor="#121216" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.6)' }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: accentColor, opacity: glowOpacity, transform: [{ scale: glowScale }] }]} />
        <View style={[styles.miniPlayerAccentLine, { backgroundColor: accentColor }]} />

        <View style={styles.miniPlayerContent}>
          <View style={styles.miniArtBox}>
            {globalCachedArt ? (
              <Image source={{ uri: globalCachedArt }} style={styles.miniArtImg} resizeMode="contain" />
            ) : (
              <LinearGradient colors={[accentColor, `${accentColor}bb`]} style={styles.miniArtImg}>
                <Music color="rgba(255,255,255,0.7)" size={18} />
              </LinearGradient>
            )}
            {isPlaying && <View style={[styles.miniPlayingDot, { backgroundColor: accentColor }]} />}
          </View>

          <View style={styles.miniTextBox}>
            <Text style={styles.miniTitle} numberOfLines={1}>
              {globalTrack.title}
            </Text>
            <Text style={styles.miniArtist} numberOfLines={1}>
              {globalTrack.artist}
            </Text>
          </View>

          <ScaleButton onPress={onTogglePlay} activeScale={0.82}>
            <View style={[styles.miniPlayBtn, { backgroundColor: accentColor }]}>
              {isAudioLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : isPlaying ? (
                <Pause color="#fff" size={20} fill="#fff" />
              ) : (
                <Play color="#fff" size={20} fill="#fff" />
              )}
            </View>
          </ScaleButton>
        </View>
      </Pressable>
    </MountReveal>
  );
};

export const MiniPlayer = memo(MiniPlayerComponent);

const styles = StyleSheet.create({
  miniPlayer: {
    position: 'absolute',
    bottom: 20,
    left: 14,
    right: 14,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
    zIndex: 50,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  miniPlayerContent: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniPlayerAccentLine: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 2,
    borderRadius: 1,
    opacity: 0.6,
  },
  miniArtBox: {
    position: 'relative',
  },
  miniArtImg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  miniPlayingDot: {
    position: 'absolute',
    top: -2,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#030305',
  },
  miniTextBox: {
    flex: 1,
    justifyContent: 'center',
  },
  miniTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  miniArtist: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    marginTop: 2,
  },
  miniPlayBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});