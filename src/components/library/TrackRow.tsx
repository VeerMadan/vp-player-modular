import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Image } from 'react-native';
import { MoreVertical, Music } from 'lucide-react-native';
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

const areTracksEqual = (prev: TrackRowProps, next: TrackRowProps) =>
  prev.track.url === next.track.url &&
  prev.track.title === next.track.title &&
  prev.track.artist === next.track.artist &&
  prev.isActive === next.isActive &&
  prev.isPlaying === next.isPlaying &&
  prev.art === next.art &&
  prev.accentColor === next.accentColor;

const TrackRowComponent = ({
  track,
  isActive,
  isPlaying,
  art,
  accentColor,
  onPress,
  onMenu,
  index,
}: TrackRowProps) => {
  return (
    <View style={styles.wrapper}>
      <TouchableOpacity
        style={[
          styles.trackRow,
          isActive && [styles.activeRow, { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: `${accentColor}25` }],
        ]}
        onPress={() => onPress(index)}
        onLongPress={(e) => onMenu(e, track.url, track.title)}
        activeOpacity={0.7}
      >
        {/* Track Thumbnail */}
        <View style={styles.trackArtBox}>
          {art ? (
            <Image source={{ uri: art }} style={styles.trackArtImg} resizeMode="cover" />
          ) : (
            <View style={[styles.fallbackArt, { backgroundColor: isActive ? `${accentColor}22` : 'rgba(255,255,255,0.04)' }]}>
              <Music color={isActive ? accentColor : 'rgba(255,255,255,0.25)'} size={20} />
            </View>
          )}
          {isActive && isPlaying && (
            <View style={[styles.playingBeaconOverlay, { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
              <NowPlayingBeacon accentColor={accentColor} />
            </View>
          )}
        </View>

        {/* Track Info */}
        <View style={styles.trackInfoBox}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {isActive && <View style={[styles.activeDot, { backgroundColor: accentColor }]} />}
            <Text
              style={[
                styles.trackTitle,
                isActive && { fontWeight: '700' },
              ]}
              numberOfLines={1}
            >
              {track.title || 'Unknown Title'}
            </Text>
          </View>
          <Text style={styles.trackArtist} numberOfLines={1}>
            {track.artist || 'Unknown Artist'}
          </Text>
        </View>

        {/* 3-Dot Options Button */}
        <TouchableOpacity
          hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
          onPress={(e) => onMenu(e, track.url, track.title)}
          style={styles.trackMenuBtn}
          activeOpacity={0.6}
        >
          <MoreVertical color="rgba(255,255,255,0.35)" size={18} />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
};

export const TrackRow = memo(TrackRowComponent, areTracksEqual);

const styles = StyleSheet.create({
  wrapper: {
    height: 72,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginVertical: 2,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  activeRow: {
    borderWidth: 1,
  },
  trackArtBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  trackArtImg: {
    width: '100%',
    height: '100%',
  },
  fallbackArt: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playingBeaconOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  trackInfoBox: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 10,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  trackTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.1,
    flex: 1,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    marginTop: 3,
    fontWeight: '400',
  },
  trackMenuBtn: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
});