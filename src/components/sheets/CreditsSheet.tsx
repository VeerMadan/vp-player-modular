import React, { memo, useRef, useEffect } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TouchableOpacity, View,
  Linking, Animated, Dimensions, PanResponder,
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { ChevronDown, ExternalLink, Sparkles, User, Globe, Video, Camera } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

const { width, height } = Dimensions.get('window');
const SHEET_HEIGHT = Math.min(520, height * 0.72);

type CreditsSheetProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
};

const CreditsSheetComponent = ({ visible, accentColor, onClose }: CreditsSheetProps) => {
  const panY = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  const dismissSheet = () => {
    Animated.parallel([
      Animated.timing(panY, {
        toValue: SHEET_HEIGHT,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => onClose());
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 5,
      onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dy > 6,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          panY.setValue(gesture.dy);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 100 || gesture.vy > 0.5) {
          dismissSheet();
        } else {
          Animated.spring(panY, {
            toValue: 0,
            friction: 8,
            tension: 80,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(panY, {
          toValue: 0,
          friction: 8,
          tension: 75,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      panY.setValue(SHEET_HEIGHT);
      backdropAnim.setValue(0);
    }
  }, [visible, panY, backdropAnim]);

  const links = [
    { label: 'veermadan.dev', url: 'https://veermadan.dev', icon: Globe },
    { label: 'instagram/veermxdan', url: 'https://instagram.com/veermxdan', icon: Camera },
    { label: 'youtube/@veplexity', url: 'https://youtube.com/@veplexity', icon: Video },
  ];

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismissSheet}>
      <View style={styles.overlay}>
        {/* Backdrop */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismissSheet}>
            <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={25} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
          </Pressable>
        </Animated.View>

        {/* Draggable Bottom Sheet */}
        <Animated.View
          style={[
            styles.sheet,
            {
              transform: [{ translateY: panY }],
            },
          ]}
          {...panResponder.panHandlers}
        >
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={50} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,16,0.92)' }]} />

          {/* Tactile Drag Handle Bar */}
          <View style={styles.dragHandleContainer}>
            <View style={[styles.dragPill, { backgroundColor: `${accentColor}80` }]} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.headerIconBox, { backgroundColor: `${accentColor}20` }]}>
                <Sparkles color={accentColor} size={18} />
              </View>
              <Text style={styles.headerTitle}>DEVELOPER CREDITS</Text>
            </View>
            <ScaleButton onPress={dismissSheet}>
              <View style={styles.closeBtn}>
                <ChevronDown color="rgba(255,255,255,0.7)" size={20} />
              </View>
            </ScaleButton>
          </View>

          {/* Profile Card */}
          <View style={styles.profileCard}>
            <View style={[styles.avatarBox, { borderColor: `${accentColor}60` }]}>
              <User color={accentColor} size={36} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.devName}>Veer Madan</Text>
              <Text style={[styles.devAlias, { color: accentColor }]}>@veplexity</Text>
              <Text style={styles.devBio}>Lead Architect & Designer of VP Player</Text>
            </View>
          </View>

          {/* Connect Links */}
          <View style={styles.linksContainer}>
            <Text style={styles.linksSectionHeader}>CONNECT & FOLLOW</Text>
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <TouchableOpacity
                  key={link.url}
                  style={styles.linkRow}
                  onPress={() => Linking.openURL(link.url).catch(() => {})}
                  activeOpacity={0.7}
                >
                  <View style={[styles.linkIconBox, { backgroundColor: `${accentColor}18` }]}>
                    <Icon color={accentColor} size={18} />
                  </View>
                  <Text style={styles.linkLabel}>{link.label}</Text>
                  <ExternalLink color="rgba(255,255,255,0.3)" size={16} />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Crafted with passion • Vice City Edition</Text>
            <Text style={styles.dragHint}>Drag down to close</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export const CreditsSheet = memo(CreditsSheetComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    height: SHEET_HEIGHT,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 22,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 25,
  },
  dragHandleContainer: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  dragPill: {
    width: 44,
    height: 5,
    borderRadius: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: 'rgba(255,255,255,0.6)',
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  avatarBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  devName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  devAlias: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
    letterSpacing: 0.5,
  },
  devBio: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    marginTop: 4,
  },
  linksContainer: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  linksSectionHeader: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 10,
    marginLeft: 4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  linkIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  linkLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    marginTop: 16,
  },
  footerText: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 11,
    letterSpacing: 1,
  },
  dragHint: {
    color: 'rgba(255,255,255,0.18)',
    fontSize: 10,
    marginTop: 4,
  },
});
