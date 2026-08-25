import React, { memo, useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Folder, MoreHorizontal, Music } from 'lucide-react-native';
import { ArtworkImage } from '../common/ArtworkImage';
import { getArtworkUri } from '../../utils/getArtworkUri';

type PlaylistCardProps = {
  item: any;
  index: number;
  accentColor?: string;
  artworkCache?: Record<string, string>;
  onPress: () => void;
  onPickCover: () => void;
  onMenu: (event?: any) => void;
};

const arePlaylistsEqual = (prev: PlaylistCardProps, next: PlaylistCardProps) =>
  prev.item.id === next.item.id &&
  prev.item.name === next.item.name &&
  prev.item.cover === next.item.cover &&
  (prev.item.tracks?.length || 0) === (next.item.tracks?.length || 0) &&
  prev.accentColor === next.accentColor &&
  prev.artworkCache === next.artworkCache;

const PlaylistCardComponent = ({
  item,
  accentColor = '#fa243c',
  artworkCache = {},
  onPress,
  onPickCover,
  onMenu,
}: PlaylistCardProps) => {
  const distinctArtworks = useMemo(() => {
    if (item.cover) return [item.cover];
    if (!item.tracks || item.tracks.length === 0) return [];

    const arts: string[] = [];
    const seen = new Set<string>();

    for (const track of item.tracks) {
      const art = getArtworkUri(track, artworkCache);
      if (art && !seen.has(art)) {
        seen.add(art);
        arts.push(art);
        if (arts.length >= 4) break;
      }
    }
    return arts;
  }, [item.cover, item.tracks, artworkCache]);

  const renderCover = () => {
    // 1. Single custom cover or 1-3 track artworks
    if (item.cover || distinctArtworks.length === 1 || distinctArtworks.length === 2 || distinctArtworks.length === 3) {
      const coverUri = item.cover || distinctArtworks[0];
      return (
        <ArtworkImage
          uri={coverUri}
          accentColor={accentColor}
          borderRadius={16}
          size={64}
          resizeMode="cover"
          style={styles.playlistCover}
        />
      );
    }

    // 2. 2x2 Mosaic Grid for 4+ track artworks (Spotify/Apple Music style)
    if (distinctArtworks.length >= 4) {
      return (
        <View style={styles.mosaicContainer}>
          <View style={styles.mosaicRow}>
            <Image source={{ uri: distinctArtworks[0] }} style={styles.mosaicTile} resizeMode="cover" />
            <Image source={{ uri: distinctArtworks[1] }} style={styles.mosaicTile} resizeMode="cover" />
          </View>
          <View style={styles.mosaicRow}>
            <Image source={{ uri: distinctArtworks[2] }} style={styles.mosaicTile} resizeMode="cover" />
            <Image source={{ uri: distinctArtworks[3] }} style={styles.mosaicTile} resizeMode="cover" />
          </View>
        </View>
      );
    }

    // 3. Empty state placeholder
    return (
      <View style={[styles.playlistCoverEmpty, { backgroundColor: `${accentColor}12` }]}>
        <Folder color={accentColor} size={28} strokeWidth={1.5} />
      </View>
    );
  };

  return (
    <TouchableOpacity style={styles.playlistCard} onPress={onPress} onLongPress={onMenu} activeOpacity={0.7}>
      <Pressable onPress={onPickCover} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        {renderCover()}
      </Pressable>

      <View style={styles.playlistInfo}>
        <Text style={styles.playlistName} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.playlistMetaRow}>
          <Text style={styles.playlistMeta}>{item.tracks?.length || 0} tracks</Text>
          <View style={styles.metaDot} />
          <Text style={styles.playlistMeta}>{item.isSystem ? 'System' : 'Playlist'}</Text>
        </View>
      </View>

      <TouchableOpacity
        hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        onPress={onMenu}
        style={styles.playlistMenuBtn}
      >
        <MoreHorizontal color="rgba(255,255,255,0.4)" size={22} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

export const PlaylistCard = memo(PlaylistCardComponent, arePlaylistsEqual);

const styles = StyleSheet.create({
  playlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  playlistCover: {
    width: 64,
    height: 64,
    borderRadius: 16,
    overflow: 'hidden',
  },
  mosaicContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.04)',
    justifyContent: 'space-between',
  },
  mosaicRow: {
    flexDirection: 'row',
    width: 64,
    height: 31.5,
    justifyContent: 'space-between',
  },
  mosaicTile: {
    width: 31.5,
    height: 31.5,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  playlistCoverEmpty: {
    width: 64,
    height: 64,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  playlistInfo: {
    flex: 1,
    marginLeft: 16,
    justifyContent: 'center',
  },
  playlistName: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  playlistMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playlistMeta: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '500',
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 8,
  },
  playlistMenuBtn: {
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 10,
  },
});