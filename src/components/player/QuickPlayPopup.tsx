import React, { memo } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, Image, ActivityIndicator } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Play, Pause, X, Maximize2, Music, ListPlus } from 'lucide-react-native';
import { CustomScrubber } from './CustomScrubber';
import { AudioVisualizer } from './AudioVisualizer';
import { ScaleButton } from '../common/ScaleButton';

type QuickPlayPopupProps = {
  visible: boolean;
  track: any;
  artUri?: string | null;
  accentColor: string;
  isPlaying: boolean;
  isAudioLoading: boolean;
  onTogglePlay: () => void;
  onOpenFullPlayer: () => void;
  onAddToLocalFiles?: () => void;
  onClose: () => void;
};

const QuickPlayPopupComponent = ({
  visible,
  track,
  artUri,
  accentColor,
  isPlaying,
  isAudioLoading,
  onTogglePlay,
  onOpenFullPlayer,
  onAddToLocalFiles,
  onClose,
}: QuickPlayPopupProps) => {
  if (!visible || !track) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.85)' }]} />

          <View style={styles.topHeader}>
            <Text style={styles.badgeLabel}>EXTERNAL AUDIO PLAYBACK</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <X color="rgba(255,255,255,0.7)" size={18} />
            </TouchableOpacity>
          </View>

          <View style={styles.trackContent}>
            <View style={styles.artContainer}>
              {artUri ? (
                <Image source={{ uri: artUri }} style={styles.artImg} resizeMode="cover" />
              ) : (
                <View style={[styles.artImg, { backgroundColor: `${accentColor}20` }]}>
                  <Music color={accentColor} size={28} />
                </View>
              )}
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text>
              <Text style={styles.trackArtist} numberOfLines={1}>{track.artist || 'Unknown Artist'}</Text>
            </View>

            {isPlaying && <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />}
          </View>

          <View style={styles.scrubberWrap}>
            <CustomScrubber accentColor={accentColor} />
          </View>

          <View style={styles.actionsRow}>
            {onAddToLocalFiles && (
              <ScaleButton onPress={onAddToLocalFiles}>
                <View style={[styles.secondaryBtn, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
                  <ListPlus color="#fff" size={18} />
                  <Text style={styles.secondaryBtnText}>Save</Text>
                </View>
              </ScaleButton>
            )}

            <ScaleButton onPress={onTogglePlay} activeScale={0.88}>
              <View style={[styles.playBtn, { backgroundColor: accentColor }]}>
                {isAudioLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : isPlaying ? (
                  <Pause color="#fff" size={24} fill="#fff" />
                ) : (
                  <Play color="#fff" size={24} fill="#fff" />
                )}
              </View>
            </ScaleButton>

            <ScaleButton onPress={onOpenFullPlayer}>
              <View style={[styles.secondaryBtn, { backgroundColor: `${accentColor}25` }]}>
                <Maximize2 color={accentColor} size={18} />
                <Text style={[styles.secondaryBtnText, { color: accentColor }]}>Full App</Text>
              </View>
            </ScaleButton>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const QuickPlayPopup = memo(QuickPlayPopupComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 20,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badgeLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  artContainer: {
    width: 60,
    height: 60,
    borderRadius: 14,
    overflow: 'hidden',
    marginRight: 14,
  },
  artImg: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoBox: {
    flex: 1,
    paddingRight: 8,
  },
  trackTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  scrubberWrap: {
    marginTop: 4,
    marginBottom: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 6,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8,
  },
  secondaryBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  playBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
});
