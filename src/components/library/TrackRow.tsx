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
  prev.isActive === next.isActive &&
  prev.isPlaying === next.isPlaying &&
  prev.art === next.art;

const TrackRowComponent = ({ track, isActive, isPlaying, art, accentColor, onPress, onMenu, index }: TrackRowProps) => {
  return (
    <View style={{ height: 72 }}>
      <TouchableOpacity
        style={[styles.trackRow, isActive && { backgroundColor: 'rgba(255,255,255,0.03)' }]}
        onPress={() => onPress(index)}
        onLongPress={(e) => onMenu(e, track.url, track.title)}
        activeOpacity={0.6}
      >
        <View style={styles.trackArtBox}>
          {art ? (
            <Image source={{ uri: art }} style={styles.trackArtImg} resizeMode="cover" /> 
          ) : (
            <View style={[styles.trackArtImg, { backgroundColor: isActive ? `${accentColor}22` : 'rgba(255,255,255,0.05)' }]}>
              <Music color={isActive ? accentColor : 'rgba(255,255,255,0.3)'} size={20} />
            </View>
          )}
          {isActive && isPlaying && (
            <View style={styles.playingBadge}><NowPlayingBeacon accentColor={accentColor} /></View>
          )}
        </View>

        <View style={styles.trackInfoBox}>
          <Text style={[styles.trackTitle, isActive && { color: accentColor }]} numberOfLines={1}>{track.title}</Text>
          <Text style={styles.trackArtist} numberOfLines={1}>{track.artist}</Text>
        </View>

        <TouchableOpacity hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }} onPress={(e) => onMenu(e, track.url, track.title)} style={styles.trackMenuBtn}>
          <MoreVertical color="rgba(255,255,255,0.3)" size={20} />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
};

export const TrackRow = memo(TrackRowComponent, areTracksEqual);

const styles = StyleSheet.create({
  trackRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.04)' },
  trackArtBox: { width: 52, height: 52, marginRight: 14, borderRadius: 8, overflow: 'hidden', position: 'relative', backgroundColor: 'rgba(255,255,255,0.02)' },
  trackArtImg: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  trackInfoBox: { flex: 1, paddingRight: 8, justifyContent: 'center' },
  trackTitle: { color: '#fff', fontSize: 16, fontWeight: '600', marginBottom: 2 },
  trackArtist: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '400' },
  trackMenuBtn: { paddingLeft: 8, paddingVertical: 10 },
  playingBadge: { position: 'absolute', bottom: 2, right: 2, justifyContent: 'center', alignItems: 'center' },
});