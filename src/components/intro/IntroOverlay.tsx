import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

type IntroOverlayProps = {
  visible: boolean;
  onFinish: () => void;
  accentColor?: string;
};

const IntroOverlayComponent = ({ visible, onFinish, accentColor = '#fa243c' }: IntroOverlayProps) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const cameraScale = useRef(new Animated.Value(0.95)).current;
  const cameraTranslateY = useRef(new Animated.Value(0)).current;
  const leftPalmX = useRef(new Animated.Value(0)).current;
  const rightPalmX = useRef(new Animated.Value(0)).current;
  const sunScale = useRef(new Animated.Value(0.9)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandScale = useRef(new Animated.Value(0.88)).current;
  const brandY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (!visible) return;

    // 1. Entrance of Glowing Brand
    Animated.parallel([
      Animated.timing(brandOpacity, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandScale, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(brandY, {
        toValue: 0,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sunScale, {
        toValue: 1.05,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Cinematic Camera Dolly-in between Palm Trees
    const dollyTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(cameraScale, {
          toValue: 1.9,
          duration: 1300,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(cameraTranslateY, {
          toValue: -height * 0.08,
          duration: 1300,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(leftPalmX, {
          toValue: -width * 0.5,
          duration: 1300,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(rightPalmX, {
          toValue: width * 0.5,
          duration: 1300,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.timing(sunScale, {
          toValue: 1.6,
          duration: 1300,
          useNativeDriver: true,
        }),
        // Fade out into UI
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 500,
          delay: 800,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        onFinish();
      });
    }, 900);

    return () => {
      clearTimeout(dollyTimer);
    };
  }, [visible]);

  const handleSilentSkip = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      onFinish();
    });
  };

  if (!visible) return null;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handleSilentSkip}>
        {/* Vice City Sunset Horizon */}
        <LinearGradient
          colors={['#04000b', '#18032b', '#480942', '#8c164a', '#e84c2f', '#ff9838']}
          locations={[0, 0.2, 0.42, 0.62, 0.82, 1]}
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
          {/* Radiant Neon Sun */}
          <Animated.View
            style={[
              styles.sun,
              {
                transform: [{ scale: sunScale }],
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
          colors={['transparent', 'rgba(4,0,10,0.65)', '#030008']}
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
          <View style={[styles.monogramBox, { borderColor: `${accentColor}50` }]}>
            <Text style={[styles.monogramText, { color: accentColor }]}>VP</Text>
          </View>
          <Text style={styles.brandTitle}>VEPLEXITY</Text>
          <Text style={[styles.brandSubtitle, { color: accentColor }]}>PLAYER</Text>

          <View style={styles.lineDividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.editionText}>EXPERIENCE PURE SOUND</Text>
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
    backgroundColor: '#04000b',
  },
  sun: {
    position: 'absolute',
    bottom: height * 0.32,
    alignSelf: 'center',
    width: width * 0.54,
    height: width * 0.54,
    borderRadius: (width * 0.54) / 2,
    backgroundColor: '#ffcf3b',
    shadowColor: '#ff4e2a',
    shadowOpacity: 0.9,
    shadowRadius: 50,
    elevation: 24,
  },
  distantTrees: {
    position: 'absolute',
    bottom: height * 0.08,
    alignSelf: 'center',
    width: width * 0.92,
    height: height * 0.52,
    opacity: 0.8,
    tintColor: '#0a0116',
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
    tintColor: '#070010',
  },
  bottomFog: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: height * 0.28,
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
    backgroundColor: 'rgba(6,0,14,0.88)',
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.7,
    shadowRadius: 18,
    elevation: 14,
  },
  monogramText: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1,
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 9,
    textAlign: 'center',
    textShadowColor: 'rgba(232,76,47,0.7)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 18,
  },
  brandSubtitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 12,
    marginTop: 4,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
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
