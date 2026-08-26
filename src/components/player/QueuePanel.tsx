import React, { memo, useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, FlatList, Animated,
  Dimensions, Image, PanResponder, Vibration
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Music, Trash2, GripVertical, X } from 'lucide-react-native';
import { AudioVisualizer } from './AudioVisualizer';
import { getArtworkUri } from '../../utils/getArtworkUri';
import { ScaleButton } from '../common/ScaleButton';

const { height } = Dimensions.get('window');
const SNAP_CLOSED = height;
const SNAP_HALF = height * 0.48;
const SNAP_FULL = 50;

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

type DraggableQueueItemProps = {
  item: any;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  accentColor: string;
  artworkCache: Record<string, string>;
  onSelect: () => void;
  onRemove?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  isFirst: boolean;
  isLast: boolean;
};

const DraggableQueueItem = memo(({
  item,
  index,
  isCurrent,
  isPlaying,
  accentColor,
  artworkCache,
  onSelect,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}: DraggableQueueItemProps) => {
  const panY = useRef(new Animated.Value(0)).current;
  const isDragging = useRef(false);

  const dragResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        isDragging.current = true;
        try {
          Vibration.vibrate(10);
        } catch {}
      },
      onPanResponderMove: (_, g) => {
        panY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        isDragging.current = false;
        const dy = g.dy;

        if (dy < -30 && !isFirst && onMoveUp) {
          onMoveUp();
        } else if (dy > 30 && !isLast && onMoveDown) {
          onMoveDown();
        }

        Animated.spring(panY, {
          toValue: 0,
          friction: 6,
          tension: 60,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const artUri = getArtworkUri(item, artworkCache);

  return (
    <Animated.View
      style={[
        styles.itemContainer,
        isCurrent && [styles.currentQueueItem, { borderColor: `${accentColor}40` }],
        {
          transform: [{ translateY: panY }],
        },
      ]}
    >
      <TouchableOpacity
        style={styles.itemClickable}
        onPress={onSelect}
        activeOpacity={0.7}
      >
        <View style={styles.itemArtBox}>
          {artUri ? (
            <Image source={{ uri: artUri }} style={styles.itemArt} resizeMode="cover" />
          ) : (
            <View style={[styles.itemArt, { backgroundColor: isCurrent ? `${accentColor}25` : 'rgba(255,255,255,0.04)' }]}>
              <Music color={isCurrent ? accentColor : 'rgba(255,255,255,0.3)'} size={18} />
            </View>
          )}
        </View>

        <View style={styles.textContainer}>
          <Text style={[styles.itemTitle, isCurrent && { color: '#ffffff', fontWeight: '800' }]} numberOfLines={1}>
            {item.title || 'Unknown Title'}
          </Text>
          <Text style={styles.itemArtist} numberOfLines={1}>
            {item.artist || 'Unknown Artist'}
          </Text>
        </View>

        {isCurrent && (
          <View style={styles.visualizerWrap}>
            <AudioVisualizer isPlaying={isPlaying} accentColor={accentColor} />
          </View>
        )}
      </TouchableOpacity>

      {!isCurrent && (
        <View style={styles.itemActions}>
          {/* Hold and Drag Grip */}
          <View style={styles.gripHitArea} {...dragResponder.panHandlers}>
            <GripVertical color="rgba(255,255,255,0.4)" size={20} />
          </View>

          {/* Remove Track */}
          {onRemove && (
            <TouchableOpacity onPress={onRemove} style={styles.deleteBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Trash2 color="#ff4757" size={16} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </Animated.View>
  );
});

const QueuePanelComponent = ({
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
  const [renderVisible, setRenderVisible] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRenderVisible(true);
      currentSnapRef.current = SNAP_HALF;
      Animated.spring(panY, {
        toValue: SNAP_HALF,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }).start();
    } else {
      currentSnapRef.current = SNAP_CLOSED;
      Animated.timing(panY, {
        toValue: height,
        duration: 250,
        useNativeDriver: true,
      }).start(() => {
        setRenderVisible(false);
      });
    }
  }, [visible, panY]);

  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderMove: (_, g) => {
        const nextVal = currentSnapRef.current + g.dy;
        if (nextVal >= SNAP_FULL) {
          panY.setValue(nextVal);
        }
      },
      onPanResponderRelease: (_, g) => {
        const currentY = currentSnapRef.current + g.dy;
        const velocity = g.vy;

        if (velocity > 0.8 || currentY > height * 0.7) {
          currentSnapRef.current = SNAP_CLOSED;
          Animated.timing(panY, {
            toValue: height,
            duration: 180,
            useNativeDriver: true,
          }).start(() => onClose());
        } else if (velocity < -0.8 || currentY < height * 0.3) {
          currentSnapRef.current = SNAP_FULL;
          Animated.spring(panY, {
            toValue: SNAP_FULL,
            friction: 8,
            tension: 65,
            useNativeDriver: true,
          }).start();
        } else {
          currentSnapRef.current = SNAP_HALF;
          Animated.spring(panY, {
            toValue: SNAP_HALF,
            friction: 8,
            tension: 65,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!renderVisible) return null;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          transform: [{ translateY: panY }],
        },
      ]}
    >
      <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={50} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,16,0.94)' }]} />

      {/* Sheet Drag Header */}
      <View style={styles.headerBlock} {...sheetPanResponder.panHandlers}>
        <View style={[styles.sheetHandle, { backgroundColor: `${accentColor}80` }]} />
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.panelTitle}>UP NEXT</Text>
            <Text style={styles.panelSubtitle}>{queue.length} Tracks in Queue</Text>
          </View>
          <ScaleButton onPress={onClose}>
            <View style={styles.closeBtn}>
              <X color="rgba(255,255,255,0.7)" size={18} />
            </View>
          </ScaleButton>
        </View>
      </View>

      {/* Queue Track List */}
      <FlatList
        data={queue}
        keyExtractor={(item, idx) => `${item.url}_${idx}`}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        renderItem={({ item, index }) => {
          const isCurrent = currentTrack?.url === item.url;
          return (
            <DraggableQueueItem
              item={item}
              index={index}
              isCurrent={isCurrent}
              isPlaying={isPlaying}
              accentColor={accentColor}
              artworkCache={artworkCache}
              onSelect={() => onTrackSelect(index)}
              onRemove={onRemoveTrack ? () => onRemoveTrack(index) : undefined}
              onMoveUp={onMoveTrack ? () => onMoveTrack(index, index - 1) : undefined}
              onMoveDown={onMoveTrack ? () => onMoveTrack(index, index + 1) : undefined}
              isFirst={index === 0}
              isLast={index === queue.length - 1}
            />
          );
        }}
      />
    </Animated.View>
  );
};

export const QueuePanel = memo(QueuePanelComponent);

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
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    elevation: 25,
  },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  panelTitle: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
  },
  panelSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 100,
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
  currentQueueItem: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
  },
  itemClickable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
  },
  itemArtBox: {
    width: 46,
    height: 46,
    borderRadius: 10,
    overflow: 'hidden',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  itemArt: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
  },
  itemTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  itemArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
  },
  visualizerWrap: {
    paddingLeft: 8,
    paddingRight: 4,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    gap: 8,
  },
  gripHitArea: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtn: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});