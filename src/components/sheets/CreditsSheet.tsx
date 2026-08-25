import React, { memo, useRef, useEffect } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TouchableOpacity, View,
  Linking, Animated, Dimensions, PanResponder,
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { ChevronDown, ExternalLink, Sparkles, User, Globe, Video, Camera } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';

const { height } = Dimensions.get('window');

type CreditsSheetProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
};

const CreditsSheetComponent = ({ visible, accentColor, onClose }: CreditsSheetProps) => {
  const sheetAnim = useRef(new Animated.Value(height)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 6,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          sheetAnim.setValue(gesture.dy);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 120 || gesture.vy > 0.6) {
          dismissSheet();
        } else {
          Animated.spring(sheetAnim, {
            toValue: 0,
            friction: 8,
            tension: 70,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(sheetAnim, {
        toValue: 0,
        friction: 8,
        tension: 65,
        useNativeDriver: true,
      }).start();
    } else {
      sheetAnim.setValue(height);
    }
  }, [visible, sheetAnim]);

  const dismissSheet = () => {
    Animated.timing(sheetAnim, {
      toValue: height,
      duration: 220,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  if (!visible) return null;

  const links = [
    { label: 'veermadan.dev', url: 'https://veermadan.dev', icon: Globe },
    { label: 'instagram/veermxdan', url: 'https://instagram.com/veermxdan', icon: Camera },
    { label: 'youtube/@veplexity', url: 'https://youtube.com/@veplexity', icon: Video },
  ];

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismissSheet}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissSheet} />

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              transform: [{ translateY: sheetAnim }],
            },
          ]}
          {...panResponder.panHandlers}
        >
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.88)' }]} />

          <View style={styles.handleBar} />

          <View style={styles.header}>
            <Text style={styles.headerTitle}>CREATOR & DEVELOPER</Text>
            <ScaleButton onPress={dismissSheet}>
              <View style={styles.closeBtn}>
                <ChevronDown color="rgba(255,255,255,0.7)" size={22} />
              </View>
            </ScaleButton>
          </View>

          <View style={styles.profileSection}>
            <View style={[styles.avatarWrap, { backgroundColor: `${accentColor}25`, borderColor: `${accentColor}50` }]}>
              <Text style={[styles.avatarLetter, { color: accentColor }]}>V</Text>
            </View>
            <Text style={styles.creatorName}>Veer Madan</Text>
            <Text style={[styles.creatorAlias, { color: accentColor }]}>VeeRM / VePlexity</Text>
            <Text style={styles.creatorBio}>Crafted for music lovers & audiophiles</Text>
          </View>

          <View style={styles.linksContainer}>
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <TouchableOpacity
                  key={link.url}
                  style={styles.linkCard}
                  onPress={() => Linking.openURL(link.url)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={[styles.linkIconBox, { backgroundColor: `${accentColor}18` }]}>
                      <Icon color={accentColor} size={16} />
                    </View>
                    <Text style={styles.linkLabel}>{link.label}</Text>
                  </View>
                  <ExternalLink color={accentColor} size={16} />
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.buildVersion}>VP Player • Build 2.5.0 Flagship</Text>
        </Animated.View>
      </View>
    </Modal>
  );
};

export const CreditsSheet = memo(CreditsSheetComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: '900',
  },
  creatorName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  creatorAlias: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  creatorBio: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 12,
  },
  linksContainer: {
    gap: 8,
    marginBottom: 10,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  linkIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buildVersion: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 16,
    letterSpacing: 2,
  },
});
