import React, { memo, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, Animated, Dimensions } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Trash2, ListMusic, Play, Info, PlusCircle, FolderPlus, Image as ImageIcon } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');
const MENU_WIDTH = 230;

type ContextMenuProps = {
  menu: any;
  onClose: () => void;
  onAction: (action: string) => void;
};

const ContextMenuComponent = ({ menu, onClose, onAction }: ContextMenuProps) => {
  const scaleAnim = useRef(new Animated.Value(0.3)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (menu) {
      setIsVisible(true);
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 85, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 160, useNativeDriver: true }),
      ]).start();
    }
  }, [menu, scaleAnim, fadeAnim]);

  const handleClose = (action?: string) => {
    Animated.parallel([
      Animated.timing(scaleAnim, { toValue: 0.85, duration: 120, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
    ]).start(() => {
      setIsVisible(false);
      if (action) onAction(action);
      else onClose();
    });
  };

  if (!menu && !isVisible) return null;

  const safeMenu = menu || { x: width / 2, y: height / 2, title: '', type: 'track' };
  
  // Keep menu neatly on-screen
  const menuHeight = safeMenu.type === 'track' ? 270 : 160;
  const top = Math.max(50, Math.min(safeMenu.y - 20, height - menuHeight - 40));
  const left = Math.max(16, Math.min(safeMenu.x - (MENU_WIDTH / 2), width - MENU_WIDTH - 16));

  return (
    <Modal visible={isVisible} transparent animationType="none" onRequestClose={() => handleClose()}>
      <Pressable style={styles.backdrop} onPress={() => handleClose()}>
        <Animated.View
          style={[
            styles.contextMenu,
            {
              top,
              left,
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(16,16,24,0.82)' }]} />

          <Text style={styles.contextTitle} numberOfLines={1}>
            {safeMenu.title}
          </Text>
          <View style={styles.contextDivider} />

          {safeMenu.type === 'track' ? (
            <>
              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('play_now')} activeOpacity={0.7}>
                <Play color="#fff" size={17} fill="#fff" />
                <Text style={styles.contextActionText}>Play Now</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('play_next')} activeOpacity={0.7}>
                <ListMusic color="#fff" size={18} />
                <Text style={styles.contextActionText}>Play Next</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('add_to_queue')} activeOpacity={0.7}>
                <PlusCircle color="#fff" size={18} />
                <Text style={styles.contextActionText}>Add to Queue</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('song_info')} activeOpacity={0.7}>
                <Info color="#fff" size={18} />
                <Text style={styles.contextActionText}>Song Details</Text>
              </TouchableOpacity>

              <View style={styles.contextDivider} />

              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('remove_track')} activeOpacity={0.7}>
                <Trash2 color="#ff4757" size={18} />
                <Text style={[styles.contextActionText, { color: '#ff4757' }]}>Remove</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('change_cover')} activeOpacity={0.7}>
                <ImageIcon color="#fff" size={18} />
                <Text style={styles.contextActionText}>Change Cover</Text>
              </TouchableOpacity>

              <View style={styles.contextDivider} />

              <TouchableOpacity style={styles.contextAction} onPress={() => handleClose('delete_playlist')} activeOpacity={0.7}>
                <Trash2 color="#ff4757" size={18} />
                <Text style={[styles.contextActionText, { color: '#ff4757' }]}>Delete Playlist</Text>
              </TouchableOpacity>
            </>
          )}
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

export const ContextMenu = memo(ContextMenuComponent);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  contextMenu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 20,
  },
  contextTitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 8,
    letterSpacing: 0.3,
  },
  contextDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginHorizontal: 12,
    marginVertical: 3,
  },
  contextAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  contextActionText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#fff',
  },
});