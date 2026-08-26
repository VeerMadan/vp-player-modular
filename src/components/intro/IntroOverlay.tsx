import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

type IntroOverlayProps = {
  visible: boolean;
  onFinish: () => void;
  accentColor?: string;
};

const IntroOverlayComponent = ({ visible, onFinish, accentColor = '#00f0ff' }: IntroOverlayProps) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const cameraScale = useRef(new Animated.Value(0.96)).current;
  const cameraTranslateY = useRef(new Animated.Value(0)).current;
  const leftPalmX = useRef(new Animated.Value(0)).current;
  const rightPalmX = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandScale = useRef(new Animated.Value(0.85)).current;
  const brandY = useRef(new Animated.Value(24)).current;
  const neonGlowPulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (!visible) return;

    // 1. Entrance of Glowing Brand & Neon Pulse
    Animated.parallel([
      Animated.timing(brandOpacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandScale, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandY, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(neonGlowPulse, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(neonGlowPulse, {
            toValue: 0.6,
            duration: 900,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      ),
    ]).start();

    // 2. Cinematic Camera Dolly-in between Twin Palm Trees
    const dollyTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(cameraScale, {
          toValue: 1.85,
          duration: 1200,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(cameraTranslateY, {
          toValue: -height * 0.06,
          duration: 1200,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(leftPalmX, {
          toValue: -width * 0.52,
          duration: 1200,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(rightPalmX, {
          toValue: width * 0.52,
          duration: 1200,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 450,
          delay: 750,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        onFinish();
      });
    }, 850);

    return () => {
      clearTimeout(dollyTimer);
    };
  }, [visible]);

  const handleSilentSkip = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onFinish();
    });
  };

  if (!visible) return null;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handleSilentSkip}>
        {/* Deep Midnight Obsidian & Neon Violet/Cyan Horizon (NO YELLOW) */}
        <LinearGradient
          colors={['#020006', '#080112', '#140224', '#1f0438', '#071630', '#020b1c']}
          locations={[0, 0.2, 0.42, 0.65, 0.85, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Dolly-In Camera Layer */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { scale: cameraScale },
                { translateY: cameraTranslateY },
              ],
            },
          ]}
        >
          {/* Ambient Midnight Cyan/Magenta Aurora Orb */}
          <Animated.View
            style={[
              styles.auroraOrb,
              {
                opacity: neonGlowPulse,
              },
            ]}
          />

          {/* Distant Cluster Trees */}
          <Image
            source={require('../../../assets/palm_trees_cluster.png')}
            style={styles.distantTrees}
            resizeMode="contain"
          />

          {/* Left Palm Tree */}
          <Animated.View
            style={[
              styles.leftPalmContainer,
              {
                transform: [{ translateX: leftPalmX }],
              },
            ]}
          >
            <Image
              source={require('../../../assets/palm_trees_twin.png')}
              style={styles.palmImg}
              resizeMode="contain"
            />
          </Animated.View>

          {/* Right Palm Tree */}
          <Animated.View
            style={[
              styles.rightPalmContainer,
              {
                transform: [{ translateX: rightPalmX }],
              },
            ]}
          >
            <Image
              source={require('../../../assets/palm_trees_twin.png')}
              style={[styles.palmImg, { transform: [{ scaleX: -1 }] }]}
              resizeMode="contain"
            />
          </Animated.View>
        </Animated.View>

        {/* Ambient Dark Bottom Vignette */}
        <LinearGradient
          colors={['transparent', 'rgba(2,0,6,0.7)', '#020006']}
          style={styles.bottomFog}
        />

        {/* Glowing Brand Presentation */}
        <Animated.View
          style={[
            styles.brandCenter,
            {
              opacity: brandOpacity,
              transform: [
                { scale: brandScale },
                { translateY: brandY },
              ],
            },
          ]}
        >
          <View style={styles.monogramBox}>
            <Text style={styles.monogramText}>VP</Text>
          </View>
          <Text style={styles.brandTitle}>VEPLEXITY</Text>
          <Text style={styles.brandSubtitle}>PLAYER</Text>

          <View style={styles.lineDividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.editionText}>VICE CITY EDITION</Text>
            <View style={styles.dividerLine} />
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

export const IntroOverlay = memo(IntroOverlayComponent);

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    backgroundColor: '#020006',
  },
  auroraOrb: {
    position: 'absolute',
    bottom: height * 0.32,
    alignSelf: 'center',
    width: width * 0.7,
    height: width * 0.7,
    borderRadius: (width * 0.7) / 2,
    backgroundColor: 'rgba(0,240,255,0.18)',
    shadowColor: '#a855f7',
    shadowOpacity: 0.9,
    shadowRadius: 60,
    elevation: 20,
  },
  distantTrees: {
    position: 'absolute',
    bottom: height * 0.08,
    alignSelf: 'center',
    width: width * 0.92,
    height: height * 0.52,
    opacity: 0.65,
    tintColor: '#050010',
  },
  leftPalmContainer: {
    position: 'absolute',
    bottom: 0,
    left: -width * 0.3,
    width: width * 0.96,
    height: height * 0.65,
  },
  rightPalmContainer: {
    position: 'absolute',
    bottom: 0,
    right: -width * 0.3,
    width: width * 0.96,
    height: height * 0.65,
  },
  palmImg: {
    width: '100%',
    height: '100%',
    tintColor: '#030008',
  },
  bottomFog: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: height * 0.3,
  },
  brandCenter: {
    position: 'absolute',
    top: height * 0.16,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  monogramBox: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(8,2,18,0.92)',
    borderWidth: 1.5,
    borderColor: 'rgba(0,240,255,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#00f0ff',
    shadowOpacity: 0.8,
    shadowRadius: 18,
    elevation: 14,
  },
  monogramText: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#00f0ff',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
    textShadowColor: 'rgba(0,240,255,0.7)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 16,
  },
  brandSubtitle: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 11,
    marginTop: 4,
    textAlign: 'center',
    color: '#00f0ff',
    textShadowColor: 'rgba(168,85,247,0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  lineDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    gap: 10,
  },
  dividerLine: {
    width: 24,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  editionText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3,
  },
});
