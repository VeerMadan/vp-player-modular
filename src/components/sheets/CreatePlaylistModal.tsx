import React, { memo, useState } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TextInput, View
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { FolderPlus, X } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

type CreatePlaylistModalProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onCreate: (name: string) => void;
};

const CreatePlaylistModalComponent = ({
  visible,
  accentColor,
  onClose,
  onCreate,
}: CreatePlaylistModalProps) => {
  const [name, setName] = useState('');

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreate(name.trim());
    setName('');
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={40} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.92)' }]} />

          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                <FolderPlus color={accentColor} size={20} />
              </View>
              <Text style={styles.title}>NEW PLAYLIST</Text>
            </View>
            <ScaleButton onPress={onClose}>
              <View style={styles.closeBtn}>
                <X color="rgba(255,255,255,0.7)" size={18} />
              </View>
            </ScaleButton>
          </View>

          {/* Input */}
          <TextInput
            style={styles.input}
            placeholder="Enter playlist name..."
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={name}
            onChangeText={setName}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleCreate}
          />

          {/* Actions */}
          <View style={styles.buttonRow}>
            <ScaleButton onPress={onClose}>
              <View style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </View>
            </ScaleButton>

            <ScaleButton onPress={handleCreate}>
              <View style={[styles.createBtn, { backgroundColor: accentColor }]}>
                <Text style={styles.createText}>Create Playlist</Text>
              </View>
            </ScaleButton>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const CreatePlaylistModal = memo(CreatePlaylistModalComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    borderRadius: 24,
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
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cancelText: {
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
    fontSize: 14,
  },
  createBtn: {
    paddingHorizontal: 22,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
});
