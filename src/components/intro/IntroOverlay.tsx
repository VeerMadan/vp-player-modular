import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, Text, View, Pressable } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

type IntroOverlayProps = {
  visible: boolean;
  onFinish: () => void;
  accentColor?: string;
};

const IntroOverlayComponent = ({ visible, onFinish }: IntroOverlayProps) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const sunTranslateY = useRef(new Animated.Value(height * 0.4)).current;
  const sunScale = useRef(new Animated.Value(0.5)).current;
  const textScale = useRef(new Animated.Value(1.1)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const bgScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) return;

    // GTA VI Miami Vice Sunrise Animation
    Animated.parallel([
      // Sun rising and scaling up
      Animated.timing(sunTranslateY, {
        toValue: 0,
        duration: 1400,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true,
      }),
      Animated.timing(sunScale, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
      // Background slow zoom
      Animated.timing(bgScale, {
        toValue: 1.15,
        duration: 2500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      // Text fade in with dramatic scale
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 800,
        delay: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textScale, {
        toValue: 1,
        duration: 1200,
        delay: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-dismiss after dramatic pause
    const timer = setTimeout(() => {
      handleSilentSkip();
    }, 2800);

    return () => clearTimeout(timer);
  }, [visible]);

  const handleSilentSkip = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 350,
      useNativeDriver: true,
    }).start(() => {
      onFinish();
    });
  };

  if (!visible) return null;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handleSilentSkip}>
        
        {/* Animated Background Zooming Layer */}
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: bgScale }] }]}>
          {/* GTA VI Tropical Sunset Gradient */}
          <LinearGradient
            colors={['#1a0b2e', '#4c1d45', '#962b50', '#d94b4b', '#f27e3d', '#f1c453']}
            locations={[0, 0.2, 0.45, 0.65, 0.85, 1]}
            style={StyleSheet.absoluteFill}
          />

          {/* Glowing Synthwave Sun */}
          <Animated.View
            style={[
              styles.sunContainer,
              {
                transform: [
                  { translateY: sunTranslateY },
                  { scale: sunScale },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={['#ffea70', '#ff9a44', '#ff4b4b']}
              style={styles.sun}
            />
            {/* Retro Sun Cutouts */}
            <View style={[styles.sunCutout, { bottom: '15%', height: 4 }]} />
            <View style={[styles.sunCutout, { bottom: '25%', height: 6 }]} />
            <View style={[styles.sunCutout, { bottom: '35%', height: 8 }]} />
            <View style={[styles.sunCutout, { bottom: '45%', height: 12 }]} />
          </Animated.View>
        </Animated.View>

        {/* Ambient Dark Bottom Fade */}
        <LinearGradient
          colors={['transparent', 'rgba(26,11,46,0.8)', '#1a0b2e']}
          locations={[0, 0.6, 1]}
          style={styles.bottomFog}
        />

        {/* Vice City / Veplexity Text */}
        <Animated.View
          style={[
            styles.textContainer,
            {
              opacity: textOpacity,
              transform: [{ scale: textScale }],
            },
          ]}
        >
          <Text style={styles.titleMain}>VEPLEXITY</Text>
          <Text style={styles.titleSub}>VICE CITY</Text>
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
    backgroundColor: '#1a0b2e',
  },
  sunContainer: {
    position: 'absolute',
    bottom: height * 0.25,
    alignSelf: 'center',
    width: width * 0.75,
    height: width * 0.75,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ff9a44',
    shadowOpacity: 1,
    shadowRadius: 50,
    elevation: 24,
  },
  sun: {
    width: '100%',
    height: '100%',
    borderRadius: (width * 0.75) / 2,
  },
  sunCutout: {
    position: 'absolute',
    width: '110%',
    backgroundColor: '#1a0b2e', // Matches bottom fog color
  },
  bottomFog: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.45,
  },
  textContainer: {
    position: 'absolute',
    top: height * 0.38,
    width: '100%',
    alignItems: 'center',
    zIndex: 10,
  },
  titleMain: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: 8,
    textShadowColor: 'rgba(255, 75, 75, 0.8)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 16,
  },
  titleSub: {
    color: '#ff9a44',
    fontSize: 42,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 2,
    marginTop: -8,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
});
