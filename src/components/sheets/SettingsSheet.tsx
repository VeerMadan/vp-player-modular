import React, { memo, useRef, useEffect } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TouchableOpacity, View,
  Switch, ScrollView, Animated, Dimensions, PanResponder,
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import {
  Volume2, Palette, HardDrive, Trash2, Sparkles, ChevronLeft, RefreshCw, FolderSearch, X
} from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

const { width, height } = Dimensions.get('window');
const SIDEBAR_WIDTH = Math.min(340, width * 0.84);

const ACCENT_PALETTE = [
  { name: 'Crimson', color: '#fa243c' },
  { name: 'Cyan', color: '#00e5ff' },
  { name: 'Violet', color: '#a855f7' },
  { name: 'Lime', color: '#a3e635' },
  { name: 'Amber', color: '#fbbf24' },
  { name: 'Rose', color: '#fb7185' },
  { name: 'Sky', color: '#38bdf8' },
  { name: 'Emerald', color: '#34d399' },
];

type SettingsSheetProps = {
  visible: boolean;
  accentColor: string;
  pauseOnInterrupt: boolean;
  cacheSizeMB: string;
  onClose: () => void;
  onSetAccentColor: (color: string) => void;
  onTogglePauseOnInterrupt: () => void;
  onClearCache: () => void;
  onReplayIntro: () => void;
  onScanDeviceStorage: () => void;
};

const SettingsSheetComponent = ({
  visible,
  accentColor,
  pauseOnInterrupt,
  cacheSizeMB,
  onClose,
  onSetAccentColor,
  onTogglePauseOnInterrupt,
  onClearCache,
  onReplayIntro,
  onScanDeviceStorage,
}: SettingsSheetProps) => {
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 8,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dx < 0) {
          slideAnim.setValue(Math.max(-SIDEBAR_WIDTH, gesture.dx));
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -60 || gesture.vx < -0.4) {
          dismissSidebar();
        } else {
          Animated.spring(slideAnim, {
            toValue: 0,
            friction: 8,
            tension: 75,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 75,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      slideAnim.setValue(-SIDEBAR_WIDTH);
      fadeAnim.setValue(0);
    }
  }, [visible, slideAnim, fadeAnim]);

  const dismissSidebar = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -SIDEBAR_WIDTH,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismissSidebar}>
      <View style={styles.overlay}>
        {/* Blurred Backdrop with Fade */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fadeAnim }]}>
          <Pressable style={styles.backdropPressable} onPress={dismissSidebar}>
            <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={30} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
          </Pressable>
        </Animated.View>

        {/* Left Side Sliding Drawer Sidebar */}
        <Animated.View
          style={[
            styles.sidebar,
            {
              transform: [{ translateX: slideAnim }],
            },
          ]}
          {...panResponder.panHandlers}
        >
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={50} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,16,0.92)' }]} />

          {/* Sidebar Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.headerIconBox, { backgroundColor: `${accentColor}22` }]}>
                <Sparkles color={accentColor} size={18} />
              </View>
              <Text style={styles.headerTitle}>PRODUCER DASHBOARD</Text>
            </View>
            <ScaleButton onPress={dismissSidebar}>
              <View style={styles.closeBtn}>
                <ChevronLeft color="rgba(255,255,255,0.7)" size={22} />
              </View>
            </ScaleButton>
          </View>

          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Playback Interruption Switch */}
            <View style={styles.card}>
              <View style={styles.cardLeft}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                  <Volume2 color={accentColor} size={18} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>Pause for Calls</Text>
                  <Text style={styles.cardSubtitle}>Auto-pause & resume on phone calls</Text>
                </View>
              </View>
              <Switch
                trackColor={{ false: '#262633', true: `${accentColor}70` }}
                thumbColor={pauseOnInterrupt ? accentColor : '#888899'}
                onValueChange={onTogglePauseOnInterrupt}
                value={pauseOnInterrupt}
              />
            </View>

            {/* Accent Theme Swatches */}
            <View style={styles.cardColumn}>
              <View style={styles.cardLeft}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                  <Palette color={accentColor} size={18} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>Accent Color</Text>
                  <Text style={styles.cardSubtitle}>Select theme palette</Text>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatchRow}>
                {ACCENT_PALETTE.map((swatch) => {
                  const isActive = accentColor === swatch.color;
                  return (
                    <ScaleButton key={swatch.color} onPress={() => onSetAccentColor(swatch.color)} activeScale={0.85}>
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: swatch.color },
                          isActive && styles.swatchActive,
                        ]}
                      >
                        {isActive && <View style={styles.swatchDot} />}
                      </View>
                    </ScaleButton>
                  );
                })}
              </ScrollView>
            </View>

            {/* Cache Storage Manager */}
            <View style={styles.card}>
              <View style={styles.cardLeft}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                  <HardDrive color={accentColor} size={18} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>Cover Cache</Text>
                  <Text style={styles.cardSubtitle}>
                    <Text style={{ color: accentColor, fontWeight: '700' }}>{cacheSizeMB} MB</Text> indexed
                  </Text>
                </View>
              </View>
              <ScaleButton onPress={onClearCache} activeScale={0.9}>
                <View style={[styles.purgeBtn, { backgroundColor: `${accentColor}20` }]}>
                  <Trash2 color={accentColor} size={15} />
                  <Text style={[styles.purgeText, { color: accentColor }]}>Purge</Text>
                </View>
              </ScaleButton>
            </View>

            {/* Rescan Storage Button */}
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => {
                dismissSidebar();
                onScanDeviceStorage();
              }}
              activeOpacity={0.7}
            >
              <View style={styles.cardLeft}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                  <FolderSearch color={accentColor} size={18} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>Rescan Storage</Text>
                  <Text style={styles.cardSubtitle}>Auto-discover offline songs</Text>
                </View>
              </View>
              <RefreshCw color="rgba(255,255,255,0.4)" size={18} />
            </TouchableOpacity>

            {/* Replay Intro Animation */}
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() => {
                dismissSidebar();
                setTimeout(() => onReplayIntro(), 180);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.cardLeft}>
                <View style={[styles.iconBox, { backgroundColor: `${accentColor}20` }]}>
                  <Sparkles color={accentColor} size={18} />
                </View>
                <View style={styles.textWrap}>
                  <Text style={styles.cardTitle}>Replay Intro</Text>
                  <Text style={styles.cardSubtitle}>Play GTA VI Vice City intro</Text>
                </View>
              </View>
              <Sparkles color={accentColor} size={18} />
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.buildVersion}>VP Player • Build 2.5.0 Flagship</Text>
              <Text style={styles.gestureHint}>Swipe left to close</Text>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

export const SettingsSheet = memo(SettingsSheetComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
  },
  backdropPressable: {
    flex: 1,
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    height: '100%',
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingTop: 48,
    paddingHorizontal: 18,
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 25,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flex: 1,
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  cardColumn: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  actionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cardSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    marginTop: 2,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 2,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  swatchDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#fff',
  },
  purgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 5,
  },
  purgeText: {
    fontWeight: '700',
    fontSize: 12,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
    paddingBottom: 20,
  },
  buildVersion: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 11,
    letterSpacing: 2,
  },
  gestureHint: {
    color: 'rgba(255,255,255,0.18)',
    fontSize: 10,
    marginTop: 4,
  },
});
