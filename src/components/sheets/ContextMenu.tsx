import React, { memo } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Trash2 } from 'lucide-react-native';

type ContextMenuProps = {
  menu: any;
  onClose: () => void;
  onAction: (action: 'remove_track' | 'delete_playlist') => void;
};

const ContextMenuComponent = ({ menu, onClose, onAction }: ContextMenuProps) => {
  if (!menu) return null;

  const top = menu.y > 700 ? 700 : menu.y;
  const left = menu.x > 210 ? menu.x - 150 : 20;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <View style={[styles.contextMenu, { top, left }]}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={30} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,15,22,0.85)' }]} />

          <Text style={styles.contextTitle} numberOfLines={1}>
            {menu.title}
          </Text>
          <View style={styles.contextDivider} />

          {menu.type === 'track' && (
            <TouchableOpacity style={styles.contextAction} onPress={() => onAction('remove_track')}>
              <Trash2 color="#fa243c" size={18} />
              <Text style={[styles.contextActionText, { color: '#fa243c' }]}>Remove Track</Text>
            </TouchableOpacity>
          )}

          {menu.type === 'playlist' && (
            <TouchableOpacity style={styles.contextAction} onPress={() => onAction('delete_playlist')}>
              <Trash2 color="#fa243c" size={18} />
              <Text style={[styles.contextActionText, { color: '#fa243c' }]}>Delete Playlist</Text>
            </TouchableOpacity>
          )}
        </View>
      </Pressable>
    </Modal>
  );
};

export const ContextMenu = memo(ContextMenuComponent);

const styles = StyleSheet.create({
  contextMenu: {
    position: 'absolute',
    width: 190,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  contextTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  contextDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginHorizontal: 12,
  },
  contextAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 10,
  },
  contextActionText: {
    fontSize: 14,
    fontWeight: '600',
  },
});