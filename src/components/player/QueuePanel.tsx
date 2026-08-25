import React, { memo, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, FlatList, Animated, Dimensions, Image, PanResponder } from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { ChevronDown, ChevronUp, Music, Trash2, GripVertical } from 'lucide-react-native';
import { AudioVisualizer } from './AudioVisualizer';
import { getArtworkUri } from '../../utils/getArtworkUri';

const { height } = Dimensions.get('window');
const SNAP_CLOSED = height;
const SNAP_HALF = height * 0.45;
const SNAP_FULL = 54;

type QueuePanelProps = {
  visible: boolean;
  onClose: () => void;
  queue: any[];
  currentTrack: any;
  isPlaying: boolean;
  accentColor: string;
  artworkCache?: Record<string, string>;
  onTrackSelect: (index: number) => void;
  onMoveTrack?: (fromIndex: number, toIndex: number) => void;
  onRemoveTrack?: (index: number) => void;
};

export const QueuePanel = memo(({
  visible,
  onClose,
  queue,
  currentTrack,
  isPlaying,
  accentColor,
  artworkCache = {},
  onTrackSelect,
  onMoveTrack,
  onRemoveTrack,
}: QueuePanelProps) => {
  const panY = useRef(new Animated.Value(height)).current;
  const currentSnapRef = useRef(SNAP_CLOSED);

  useEffect(() => {
    if (visible) {
      currentSnapRef.current = SNAP_HALF;
      Animated.spring(panY, {
        toValue: SNAP_HALF,
        friction: 8,
        tension: 55,
        useNativeDriver: true,
      }).start();
    } else {
      currentSnapRef.current = SNAP_CLOSED;
      Animated.timing(panY, {
        toValue: height,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, panY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        panY.stopAnimation((val) => {
          panY.setOffset(val);
          panY.setValue(0);
        });
      },
      onPanResponderMove: Animated.event([null, { dy: panY }], { useNativeDriver: false }),
      onPanResponderRelease: (_, gesture) => {
        panY.flattenOffset();
        const currentY = (currentSnapRef.current || SNAP_HALF) + gesture.dy;
        const velocity = gesture.vy;

        // Fling down or dragged below threshold -> Close
        if (velocity > 0.8 || currentY > height * 0.7) {
          currentSnapRef.current = SNAP_CLOSED;
          Animated.timing(panY, {
            toValue: height,
            duration: 200,
            useNativeDriver: true,
          }).start(() => onClose());
        }
        // Fling up or dragged above threshold -> Expand full
        else if (velocity < -0.8 || currentY < height * 0.3) {
          currentSnapRef.current = SNAP_FULL;
          Animated.spring(panY, {
            toValue: SNAP_FULL,
            friction: 8,
            tension: 50,
            useNativeDriver: true,
          }).start();
        }
        // Snap back to half
        else {
          currentSnapRef.current = SNAP_HALF;
          Animated.spring(panY, {
            toValue: SNAP_HALF,
            friction: 8,
            tension: 50,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!visible) return null;

  return (
    <Animated.View style={[styles.wrapper, { transform: [{ translateY: panY }] }]}>
      <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={40} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,16,0.85)' }]} />

      <View style={styles.headerBlock} {...panResponder.panHandlers}>
        <View style={styles.sheetHandle} />
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.panelTitle}>UPCOMING QUEUE</Text>
            <Text style={styles.panelSubtitle}>{queue.length} tracks</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}>
            <ChevronDown color="rgba(255,255,255,0.7)" size={22} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={queue}
        keyExtractor={(item, index) => `${item.url}_${index}`}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => {
          const isCurrent = currentTrack?.url === item.url;
          const artUri = getArtworkUri(item, artworkCache) || item.artwork;

          return (
            <View style={[styles.itemContainer, isCurrent && { backgroundColor: `${accentColor}15`, borderColor: `${accentColor}30` }]}>
              <TouchableOpacity
                style={styles.itemClickable}
                onPress={() => onTrackSelect(index)}
                activeOpacity={0.7}
              >
                <View style={styles.itemArtBox}>
                  {artUri ? (
                    <Image source={{ uri: artUri }} style={styles.itemArt} resizeMode="cover" />
                  ) : (
                    <View style={[styles.itemArt, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
                      <Music color="rgba(255,255,255,0.3)" size={16} />
                    </View>
                  )}
                </View>

                <View style={styles.textContainer}>
                  <Text style={[styles.itemTitle, isCurrent && { color: accentColor }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemArtist} numberOfLines={1}>
                    {item.artist}
                  </Text>
                </View>

                {isCurrent && (
                  <View style={styles.actionPadding}>
                    <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />
                  </View>
                )}
              </TouchableOpacity>

              {/* Reorder & Remove Controls for upcoming tracks */}
              {!isCurrent && (
                <View style={styles.reorderControls}>
                  {index > 0 && onMoveTrack && (
                    <TouchableOpacity
                      onPress={() => onMoveTrack(index, index - 1)}
                      style={styles.reorderBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <ChevronUp color="rgba(255,255,255,0.5)" size={18} />
                    </TouchableOpacity>
                  )}
                  {index < queue.length - 1 && onMoveTrack && (
                    <TouchableOpacity
                      onPress={() => onMoveTrack(index, index + 1)}
                      style={styles.reorderBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <ChevronDown color="rgba(255,255,255,0.5)" size={18} />
                    </TouchableOpacity>
                  )}
                  {onRemoveTrack && (
                    <TouchableOpacity
                      onPress={() => onRemoveTrack(index)}
                      style={styles.reorderBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Trash2 color="#ff4757" size={16} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        }}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height,
    zIndex: 999,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    elevation: 25,
  },
  headerBlock: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: 'transparent',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  panelTitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
  },
  panelSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
    overflow: 'hidden',
  },
  itemClickable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
  },
  itemArtBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    marginRight: 12,
  },
  itemArt: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    paddingRight: 8,
  },
  itemTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  itemArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  actionPadding: {
    paddingRight: 8,
  },
  reorderControls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    gap: 4,
  },
  reorderBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});