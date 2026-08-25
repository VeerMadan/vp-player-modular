import React, { memo } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, Image, ScrollView } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Music, X, Disc, FileAudio, Folder, User, Tag } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

type SongInfoModalProps = {
  visible: boolean;
  track: any;
  artUri?: string | null;
  accentColor: string;
  onClose: () => void;
};

const SongInfoModalComponent = ({ visible, track, artUri, accentColor, onClose }: SongInfoModalProps) => {
  if (!visible || !track) return null;

  const fileExt = track.url ? track.url.split('.').pop()?.toUpperCase() || 'AUDIO' : 'AUDIO';
  const cleanUri = decodeURIComponent(track.url || '');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,14,20,0.85)' }]} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>SONG DETAILS</Text>
            <ScaleButton onPress={onClose}>
              <View style={styles.closeBtn}>
                <X color="rgba(255,255,255,0.7)" size={18} />
              </View>
            </ScaleButton>
          </View>

          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.topInfo}>
              <View style={styles.artBox}>
                {artUri ? (
                  <Image source={{ uri: artUri }} style={styles.artImg} resizeMode="cover" />
                ) : (
                  <View style={[styles.artImg, { backgroundColor: `${accentColor}20` }]}>
                    <Music color={accentColor} size={32} />
                  </View>
                )}
              </View>
              <Text style={styles.trackTitle} numberOfLines={2}>{track.title}</Text>
              <Text style={styles.trackArtist} numberOfLines={1}>{track.artist || 'Unknown Artist'}</Text>
            </View>

            <View style={styles.detailsList}>
              <View style={styles.detailRow}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}18` }]}>
                  <Tag color={accentColor} size={16} />
                </View>
                <View style={styles.detailTexts}>
                  <Text style={styles.detailLabel}>Title</Text>
                  <Text style={styles.detailValue}>{track.title}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}18` }]}>
                  <User color={accentColor} size={16} />
                </View>
                <View style={styles.detailTexts}>
                  <Text style={styles.detailLabel}>Artist</Text>
                  <Text style={styles.detailValue}>{track.artist || 'Unknown Artist'}</Text>
                </View>
              </View>

              {track.album && (
                <View style={styles.detailRow}>
                  <View style={[styles.iconBox, { backgroundColor: `${accentColor}18` }]}>
                    <Disc color={accentColor} size={16} />
                  </View>
                  <View style={styles.detailTexts}>
                    <Text style={styles.detailLabel}>Album</Text>
                    <Text style={styles.detailValue}>{track.album}</Text>
                  </View>
                </View>
              )}

              <View style={styles.detailRow}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}18` }]}>
                  <FileAudio color={accentColor} size={16} />
                </View>
                <View style={styles.detailTexts}>
                  <Text style={styles.detailLabel}>Audio Format</Text>
                  <Text style={styles.detailValue}>{fileExt} Audio</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}18` }]}>
                  <Folder color={accentColor} size={16} />
                </View>
                <View style={styles.detailTexts}>
                  <Text style={styles.detailLabel}>File Path</Text>
                  <Text style={styles.detailValuePath} numberOfLines={3}>{cleanUri}</Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export const SongInfoModal = memo(SongInfoModalComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 10,
  },
  topInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  artBox: {
    width: 100,
    height: 100,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  artImg: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  detailsList: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  detailTexts: {
    flex: 1,
  },
  detailLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 2,
  },
  detailValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  detailValuePath: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
  },
});
