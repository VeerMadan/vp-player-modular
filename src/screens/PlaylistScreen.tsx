import React, { memo, useCallback, useMemo } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator } from 'react-native';
import {
  ArrowLeft, RefreshCw, Download, FolderOpen, Search, PlaySquare
} from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { useLibrary, Track } from '../context/LibraryContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { AmbientGlow } from '../components/common/AmbientGlow';
import { SearchBar } from '../components/common/SearchBar';
import { ScaleButton } from '../components/common/ScaleButton';
import { TrackRow } from '../components/library/TrackRow';
import { getArtworkUri } from '../utils/getArtworkUri';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';

type PlaylistScreenProps = {
  onOpenYouTubeDownloader: () => void;
  onOpenTrackMenu: (evt: any, track: Track) => void;
};

const PlaylistScreenComponent = ({
  onOpenYouTubeDownloader,
  onOpenTrackMenu,
}: PlaylistScreenProps) => {
  const { accentColor } = useTheme();
  const {
    activePlaylist,
    setActivePlaylistId,
    artworkCache,
    isScanningStorage,
    scanEntireStorageForLocalFiles,
    pickCustomFolderForPlaylist,
  } = useLibrary();

  const {
    globalTrack,
    isPlaying,
    loadAndPlayTrack,
  } = useAudioPlayer();

  const search = useDebouncedSearch(250);

  const filteredTracks = useMemo(() => {
    if (!activePlaylist) return [];
    const query = search.debounced.toLowerCase();
    if (!query) return activePlaylist.tracks;
    return activePlaylist.tracks.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(query) ||
        (t.artist || '').toLowerCase().includes(query)
    );
  }, [activePlaylist, search.debounced]);

  const handlePlayIndex = useCallback(
    (index: number) => {
      if (filteredTracks.length === 0) return;
      loadAndPlayTrack(filteredTracks, index);
    },
    [filteredTracks, loadAndPlayTrack]
  );

  const renderTrackItem = useCallback(
    ({ item, index }: { item: Track; index: number }) => (
      <TrackRow
        track={item}
        index={index}
        isActive={globalTrack?.url === item.url}
        isPlaying={isPlaying && globalTrack?.url === item.url}
        art={getArtworkUri(item, artworkCache) || undefined}
        accentColor={accentColor}
        onPress={handlePlayIndex}
        onMenu={(e) => onOpenTrackMenu(e, item)}
      />
    ),
    [globalTrack, isPlaying, artworkCache, accentColor, handlePlayIndex, onOpenTrackMenu]
  );

  if (!activePlaylist) return null;

  return (
    <View style={styles.container}>
      <AmbientGlow accentColor={accentColor} />

      {/* Playlist Header */}
      <View style={styles.header}>
        <ScaleButton onPress={() => setActivePlaylistId(null)}>
          <View style={styles.headerBtn}>
            <ArrowLeft color="white" size={24} />
          </View>
        </ScaleButton>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {activePlaylist.name}
        </Text>

        {activePlaylist.id === 'local_files' ? (
          <ScaleButton onPress={scanEntireStorageForLocalFiles}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              {isScanningStorage ? (
                <ActivityIndicator color={accentColor} size="small" />
              ) : (
                <RefreshCw color={accentColor} size={20} />
              )}
            </View>
          </ScaleButton>
        ) : activePlaylist.id === 'vp_downloads' ? (
          <ScaleButton onPress={onOpenYouTubeDownloader}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              <Download color={accentColor} size={20} />
            </View>
          </ScaleButton>
        ) : (
          <ScaleButton onPress={pickCustomFolderForPlaylist}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              {isScanningStorage ? (
                <ActivityIndicator color={accentColor} size="small" />
              ) : (
                <FolderOpen color={accentColor} size={20} />
              )}
            </View>
          </ScaleButton>
        )}
      </View>

      {/* Search Bar */}
      <SearchBar
        value={search.query}
        onChangeText={search.setQuery}
        placeholder="Search tracks..."
      />

      {/* Scanning Banner */}
      {isScanningStorage && (
        <View style={styles.scanningBox}>
          <ActivityIndicator color={accentColor} size="small" />
          <Text style={styles.scanningText}>Scanning storage & indexing artwork metadata...</Text>
        </View>
      )}

      {/* Tracks FlatList */}
      {activePlaylist.tracks.length === 0 ? (
        <View style={styles.emptyBox}>
          {activePlaylist.id === 'local_files' ? (
            <>
              <FolderOpen color="rgba(255,255,255,0.15)" size={48} />
              <Text style={styles.emptyText}>Local Files playlist is empty.</Text>
              <ScaleButton onPress={scanEntireStorageForLocalFiles}>
                <View style={[styles.actionCtaBtn, { backgroundColor: accentColor }]}>
                  <RefreshCw color="#fff" size={18} />
                  <Text style={styles.actionCtaBtnText}>Scan Device Storage</Text>
                </View>
              </ScaleButton>
            </>
          ) : activePlaylist.id === 'vp_downloads' ? (
            <>
              <PlaySquare color="rgba(255,255,255,0.15)" size={48} />
              <Text style={styles.emptyText}>No YouTube downloads yet.</Text>
              <ScaleButton onPress={onOpenYouTubeDownloader}>
                <View style={[styles.actionCtaBtn, { backgroundColor: accentColor }]}>
                  <Download color="#fff" size={18} />
                  <Text style={styles.actionCtaBtnText}>Download Music from YouTube</Text>
                </View>
              </ScaleButton>
            </>
          ) : (
            <>
              <FolderOpen color="rgba(255,255,255,0.15)" size={48} />
              <Text style={styles.emptyText}>Empty playlist. Tap folder icon to scan music.</Text>
            </>
          )}
        </View>
      ) : filteredTracks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Search color="rgba(255,255,255,0.15)" size={48} />
          <Text style={styles.emptyText}>No tracks match your search</Text>
        </View>
      ) : (
        <FlatList
          data={filteredTracks}
          keyExtractor={(item) => item.url}
          initialNumToRender={14}
          maxToRenderPerBatch={10}
          windowSize={5}
          updateCellsBatchingPeriod={50}
          removeClippedSubviews={true}
          getItemLayout={(_, index) => ({ length: 72, offset: 72 * index, index })}
          renderItem={renderTrackItem}
          contentContainerStyle={styles.listContainer}
        />
      )}
    </View>
  );
};

export const PlaylistScreen = memo(PlaylistScreenComponent);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 8,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 19,
    fontWeight: '800',
    flex: 1,
    letterSpacing: 0.2,
  },
  scanningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  scanningText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  listContainer: {
    paddingBottom: 140,
  },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyText: {
    color: 'rgba(255,255,255,0.35)',
    textAlign: 'center',
    marginTop: 16,
    fontSize: 14,
    lineHeight: 22,
  },
  actionCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 8,
    marginTop: 20,
  },
  actionCtaBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
});
