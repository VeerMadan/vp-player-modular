import React, { memo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, FlatList, TextInput } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Folder, Plus, X, Check } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

type Playlist = { id: string; name: string; tracks: any[]; isSystem?: boolean };

type PlaylistPickerModalProps = {
  visible: boolean;
  playlists: Playlist[];
  accentColor: string;
  onClose: () => void;
  onSelectPlaylist: (playlistId: string) => void;
  onCreateAndAdd: (playlistName: string) => void;
};

const PlaylistPickerModalComponent = ({
  visible,
  playlists,
  accentColor,
  onClose,
  onSelectPlaylist,
  onCreateAndAdd,
}: PlaylistPickerModalProps) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  if (!visible) return null;

  // Don't show system "Local Files" as a target for manual add if we want custom playlists
  const validPlaylists = playlists;

  const handleCreate = () => {
    if (!newPlaylistName.trim()) return;
    onCreateAndAdd(newPlaylistName.trim());
    setNewPlaylistName('');
    setIsCreating(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,14,20,0.85)' }]} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>ADD TO PLAYLIST</Text>
            <ScaleButton onPress={onClose}>
              <View style={styles.closeBtn}>
                <X color="rgba(255,255,255,0.7)" size={18} />
              </View>
            </ScaleButton>
          </View>

          {isCreating ? (
            <View style={styles.createBox}>
              <TextInput
                style={styles.input}
                placeholder="New Playlist Name..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={newPlaylistName}
                onChangeText={setNewPlaylistName}
                autoFocus
              />
              <ScaleButton onPress={handleCreate}>
                <View style={[styles.createBtn, { backgroundColor: accentColor }]}>
                  <Text style={styles.createBtnText}>Create & Add</Text>
                </View>
              </ScaleButton>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.newPlaylistBtn}
              onPress={() => setIsCreating(true)}
              activeOpacity={0.7}
            >
              <View style={[styles.plusIconBox, { backgroundColor: `${accentColor}20` }]}>
                <Plus color={accentColor} size={20} />
              </View>
              <Text style={[styles.newPlaylistText, { color: accentColor }]}>New Playlist</Text>
            </TouchableOpacity>
          )}

          <FlatList
            data={validPlaylists}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.playlistRow}
                onPress={() => {
                  onSelectPlaylist(item.id);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.folderIconBox, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
                  <Folder color="rgba(255,255,255,0.7)" size={20} />
                </View>
                <View style={styles.playlistInfo}>
                  <Text style={styles.playlistName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.playlistTracks}>{item.tracks?.length || 0} tracks</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
};

export const PlaylistPickerModal = memo(PlaylistPickerModalComponent);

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
    maxHeight: '75%',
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
  newPlaylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  plusIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  newPlaylistText: {
    fontSize: 15,
    fontWeight: '700',
  },
  createBox: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  createBtn: {
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  list: {
    paddingTop: 4,
    gap: 8,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  folderIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  playlistInfo: {
    flex: 1,
  },
  playlistName: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  playlistTracks: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
  },
});
