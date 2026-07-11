import React, { memo } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Folder, MoreVertical } from 'lucide-react-native';
import { useStaggeredEntrance } from '../../hooks/useStaggeredEntrance';

type PlaylistCardProps = {
    
  item: any;
  index: number;
  onPress: () => void;
  onPickCover: () => void;
  onMenu: (event?: any) => void;
};const getTrackCount = (playlist: any) =>
  Array.isArray(playlist?.tracks) ? playlist.tracks.length : 0;

const arePlaylistsEqual = (prev: PlaylistCardProps, next: PlaylistCardProps) =>
  prev.item.id === next.item.id &&
  prev.item.cover === next.item.cover &&
  getTrackCount(prev.item) === getTrackCount(next.item);

const PlaylistCardComponent = ({ item, index, onPress, onPickCover, onMenu }: PlaylistCardProps) => {
  const anim = useStaggeredEntrance(index, 100);

  return (
    <Animated.View style={{ opacity: anim.opacity, transform: [{ translateY: anim.translateY }] }}>
      <TouchableOpacity style={styles.playlistCard} onPress={onPress} onLongPress={onMenu} activeOpacity={0.75}>
        <Pressable onPress={onPickCover} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          {item.cover ? (
            <Image source={{ uri: item.cover }} style={styles.playlistCover} resizeMode="contain" />
          ) : (
            <View style={styles.playlistCoverEmpty}>
              <Folder color="rgba(255,255,255,0.4)" size={22} />
            </View>
          )}
        </Pressable>

        <View style={styles.playlistInfo}>
          <Text style={styles.playlistName} numberOfLines={1}>
            {item.name}
          </Text>

          <View style={styles.playlistMetaRow}>
            <Text style={styles.playlistMeta}>{getTrackCount(item)} tracks</Text>
            <ChevronRight color="rgba(255,255,255,0.2)" size={16} />
          </View>
        </View>

        <TouchableOpacity
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          onPress={onMenu}
          style={styles.playlistMenuBtn}
        >
          <MoreVertical color="rgba(255,255,255,0.3)" size={20} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const PlaylistCard = memo(PlaylistCardComponent, arePlaylistsEqual);

const styles = StyleSheet.create({
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 18,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  playlistCover: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  playlistCoverEmpty: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playlistInfo: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
  },
  playlistName: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  playlistMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  playlistMeta: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
  },
  playlistMenuBtn: {
    paddingLeft: 8,
    paddingVertical: 10,
  },
});