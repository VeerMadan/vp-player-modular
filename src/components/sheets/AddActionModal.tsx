import React, { memo } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { FolderPlus, PlaySquare, X } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

type AddActionModalProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onCreatePlaylist: () => void;
  onDownloadYouTube: () => void;
};

const AddActionModalComponent = ({
  visible,
  accentColor,
  onClose,
  onCreatePlaylist,
  onDownloadYouTube,
}: AddActionModalProps) => {
  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,14,22,0.88)' }]} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>ADD NEW CONTENT</Text>
            <ScaleButton onPress={onClose}>
              <View style={styles.closeBtn}>
                <X color="rgba(255,255,255,0.7)" size={18} />
              </View>
            </ScaleButton>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                onClose();
                onCreatePlaylist();
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                <FolderPlus color={accentColor} size={22} />
              </View>
              <View style={styles.actionTexts}>
                <Text style={styles.actionTitle}>Create New Playlist</Text>
                <Text style={styles.actionSubtitle}>Organize your offline music tracks</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                onClose();
                onDownloadYouTube();
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBox, { backgroundColor: 'rgba(255,50,50,0.18)' }]}>
                <PlaySquare color="#ff4444" size={22} />
              </View>
              <View style={styles.actionTexts}>
                <Text style={styles.actionTitle}>Download from YouTube</Text>
                <Text style={styles.actionSubtitle}>Grab audio formats via link directly</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const AddActionModal = memo(AddActionModalComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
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
    letterSpacing: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actions: {
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  actionTexts: {
    flex: 1,
  },
  actionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  actionSubtitle: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 13,
  },
});
