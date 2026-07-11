import React, { memo } from 'react';
import { Animated, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MoreVertical, Music } from 'lucide-react-native';
import { useStaggeredEntrance } from '../../hooks/useStaggeredEntrance';
import { NowPlayingBeacon } from '../player/NowPlayingBeacon';

type TrackRowProps = {
  track: any;
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  art?: string | null;
  accentColor: string;
  onPress: (index: number) => void;
  onMenu: (event: any, url: string, title: string) => void;
};

const TRACK_ROW_H = 72;

const areTracksEqual = (prev: TrackRowProps, next: TrackRowProps) =>
  prev.track.url === next.track.url &&
  prev.track.title === next.track.title &&
  prev.isActive === next.isActive &&
  prev.isPlaying === next.isPlaying &&
  prev.art === next.art &&
  prev.accentColor === next.accentColor &&
  prev.index === next.index;

const TrackRowComponent = ({
  track,
  index,
  isActive,
  isPlaying,
  art,
  accentColor,
  onPress,
  onMenu,
}: TrackRowProps) => {
  const anim = useStaggeredEntrance(index, 0);

  return (
    <Animated.View style={{ height: TRACK_ROW_H, opacity: anim.opacity, transform: [{ translateY: anim.translateY }] }}>
      <TouchableOpacity
        style={[styles.trackRow, isActive && { backgroundColor: `${accentColor}18` }]}
        onPress={() => onPress(index)}
        onLongPress={(e) => onMenu(e, track.url, track.title)}
        activeOpacity={0.7}
      >
        <View style={styles.trackArtBox}>
          {art ? (
            <Image source={{ uri: art }} style={styles.trackArtImg} resizeMode="contain" />
          ) : (
            <View style={[styles.trackArtImg, { backgroundColor: isActive ? `${accentColor}22` : 'rgba(255,255,255,0.05)' }]}>
              <Music color={isActive ? accentColor : 'rgba(255,255,255,0.3)'} size={16} />
            </View>
          )}

          {isActive && isPlaying && (
  <View style={styles.playingBadge}>
    <NowPlayingBeacon accentColor={accentColor} />
  </View>
)}
        </View>

        <View style={styles.trackInfoBox}>
          <Text style={[styles.trackTitle, isActive && { color: accentColor }]} numberOfLines={1}>
            {track.title}
          </Text>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {track.artist}
          </Text>
        </View>

        <TouchableOpacity
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          onPress={(e) => onMenu(e, track.url, track.title)}
          style={styles.trackMenuBtn}
        >
          <MoreVertical color="rgba(255,255,255,0.25)" size={20} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

export const TrackRow = memo(TrackRowComponent, areTracksEqual);

const styles = StyleSheet.create({
  trackRow: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 14,
    marginBottom: 6,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  trackArtBox: {
    width: 50,
    height: 50,
    marginRight: 14,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  trackArtImg: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackInfoBox: {
    flex: 1,
    paddingRight: 8,
  },
  trackTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 3,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
  },
  trackMenuBtn: {
    paddingLeft: 8,
    paddingVertical: 10,
  },
playingBadge: {
  position: 'absolute',
  bottom: 2,
  right: 2,
  justifyContent: 'center',
  alignItems: 'center',
},
});