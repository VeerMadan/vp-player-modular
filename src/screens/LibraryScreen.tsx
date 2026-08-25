import React, { memo, useState, useCallback, useMemo } from 'react';
import { StyleSheet, Text, View, FlatList, TextInput } from 'react-native';
import { Plus, Sliders, Info, Music, Folder } from 'lucide-react-native';

import { useTheme } from '../context/ThemeContext';
import { useLibrary, Playlist } from '../context/LibraryContext';
import { AmbientGlow } from '../components/common/AmbientGlow';
import { SearchBar } from '../components/common/SearchBar';
import { ScaleButton } from '../components/common/ScaleButton';
import { PlaylistCard } from '../components/library/PlaylistCard';
import { MountReveal } from '../components/common/MountReveal';
import { useDebouncedSearch } from '../hooks/useDebouncedSearch';

type LibraryScreenProps = {
  onOpenAddAction: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onOpenPlaylistMenu: (evt: any, playlistId: string, title: string) => void;
};

const LibraryScreenComponent = ({
  onOpenAddAction,
  onOpenSettings,
  onOpenCredits,
  onOpenPlaylistMenu,
}: LibraryScreenProps) => {
  const { accentColor } = useTheme();
  const {
    playlists,
    artworkCache,
    setActivePlaylistId,
    pickPlaylistCover,
    createPlaylist,
  } = useLibrary();

  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const search = useDebouncedSearch(250);

  const filteredPlaylists = useMemo(
    () => playlists.filter(p => (p.name || '').toLowerCase().includes(search.debounced.toLowerCase())),
    [playlists, search.debounced]
  );

  const totalTracks = useMemo(
    () => playlists.reduce((sum, p) => sum + (p.tracks?.length || 0), 0),
    [playlists]
  );

  const handleCreate = useCallback(() => {
    if (!newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName);
    setNewPlaylistName('');
    setIsCreatingPlaylist(false);
  }, [newPlaylistName, createPlaylist]);

  const renderItem = useCallback(
    ({ item, index }: { item: Playlist; index: number }) => (
      <PlaylistCard
        item={item}
        index={index}
        accentColor={accentColor}
        artworkCache={artworkCache}
        onPress={() => setActivePlaylistId(item.id)}
        onPickCover={() => pickPlaylistCover(item.id)}
        onMenu={(e: any) => onOpenPlaylistMenu(e, item.id, item.name)}
      />
    ),
    [accentColor, artworkCache, setActivePlaylistId, pickPlaylistCover, onOpenPlaylistMenu]
  );

  return (
    <View style={styles.container}>
      <AmbientGlow accentColor={accentColor} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Library</Text>
        <View style={styles.headerActions}>
          <ScaleButton onPress={onOpenAddAction}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              <Plus color={accentColor} size={22} />
            </View>
          </ScaleButton>
          <ScaleButton onPress={onOpenSettings}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              <Sliders color={accentColor} size={20} />
            </View>
          </ScaleButton>
          <ScaleButton onPress={onOpenCredits}>
            <View style={[styles.headerBtn, { backgroundColor: `${accentColor}18` }]}>
              <Info color={accentColor} size={20} />
            </View>
          </ScaleButton>
        </View>
      </View>

      {/* Search Bar */}
      <SearchBar
        value={search.query}
        onChangeText={search.setQuery}
        placeholder="Search playlists..."
      />

      {/* Statistics Row */}
      <View style={styles.statsRow}>
        <View style={[styles.statBadge, { backgroundColor: `${accentColor}12` }]}>
          <Music color={accentColor} size={14} />
          <Text style={[styles.statText, { color: accentColor }]}>
            {totalTracks} tracks
          </Text>
        </View>
        <View style={[styles.statBadge, { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
          <Folder color="rgba(255,255,255,0.4)" size={14} />
          <Text style={styles.statText}>{playlists.length} playlists</Text>
        </View>
      </View>

      {/* Create Playlist Input */}
      {isCreatingPlaylist && (
        <MountReveal>
          <View style={styles.createBox}>
            <TextInput
              style={styles.createInput}
              placeholder="New Playlist Name..."
              placeholderTextColor="#555"
              value={newPlaylistName}
              onChangeText={setNewPlaylistName}
              autoFocus
            />
            <ScaleButton onPress={handleCreate}>
              <View style={[styles.createBtn, { backgroundColor: accentColor }]}>
                <Text style={styles.createBtnText}>Create</Text>
              </View>
            </ScaleButton>
          </View>
        </MountReveal>
      )}

      {/* Playlists FlatList */}
      <View style={styles.listFlex}>
        {filteredPlaylists.length === 0 ? (
          <View style={styles.emptyBox}>
            <Music color="rgba(255,255,255,0.15)" size={48} />
            <Text style={styles.emptyText}>
              {search.debounced
                ? 'No playlists match your search'
                : 'No playlists yet. Tap + to add music or create a playlist.'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredPlaylists}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
};

export const LibraryScreen = memo(LibraryScreenComponent);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 30,
    fontWeight: '800',
    flex: 1,
    marginLeft: 4,
    letterSpacing: 0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
  statsRow: {
    paddingHorizontal: 20,
    marginBottom: 12,
    flexDirection: 'row',
    gap: 10,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '600',
  },
  createBox: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 10,
  },
  createInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#fff',
    padding: 16,
    borderRadius: 14,
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  createBtn: {
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 112,
    height: 56,
    paddingHorizontal: 24,
    borderRadius: 16,
  },
  createBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.2,
  },
  listFlex: {
    flex: 1,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 140,
    paddingTop: 4,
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
});
