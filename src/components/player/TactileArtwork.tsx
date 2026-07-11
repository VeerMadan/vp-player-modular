import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Image, PanResponder, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { Music } from 'lucide-react-native';

type TactileArtworkProps = {
  artUri?: string | null;
  accentColor: string;
};

const { width } = Dimensions.get('window');

const TactileArtworkComponent = ({ artUri, accentColor }: TactileArtworkProps) => {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
       Animated.timing(floatAnim, {
  toValue: 1,
  duration: 4200,
  easing: Easing.inOut(Easing.sin),
  useNativeDriver: true,
}),
Animated.timing(floatAnim, {
  toValue: 0,
  duration: 4200,
  easing: Easing.inOut(Easing.sin),
  useNativeDriver: true,
}),
      ])
    ).start();
  }, [floatAnim]);

  const tiltResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => {
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 5,
          tension: 40,
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  const rotateX = pan.y.interpolate({
    inputRange: [-150, 150],
    outputRange: ['12deg', '-12deg'],
    extrapolate: 'clamp',
  });
  const rotateY = pan.x.interpolate({
    inputRange: [-150, 150],
    outputRange: ['-12deg', '12deg'],
    extrapolate: 'clamp',
  });
  const glareTranslateX = pan.x.interpolate({
    inputRange: [-150, 150],
    outputRange: [-200, 200],
    extrapolate: 'clamp',
  });
  const glareOpacity = pan.x.interpolate({
    inputRange: [-150, 0, 150],
    outputRange: [0.5, 0, 0.5],
    extrapolate: 'clamp',
  });
  const translateY = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });
  const shadowOpacity = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.7] });
  const artSize = width * 0.78;

  return (
    <Animated.View style={[styles.artworkWrap, { transform: [{ translateY }] }]}>
      <Animated.View
        style={[
          styles.artworkShadow,
          {
            width: artSize,
            height: artSize,
            backgroundColor: accentColor,
            opacity: shadowOpacity,
            transform: [{ scale: 1.08 }],
          },
        ]}
        pointerEvents="none"
      />

      <Animated.View
        style={{
          width: artSize,
          height: artSize,
          justifyContent: 'center',
          alignItems: 'center',
          transform: [{ perspective: 900 }, { rotateX }, { rotateY }],
        }}
        {...tiltResponder.panHandlers}
      >
        {artUri ? (
          <Image source={{ uri: artUri }} style={[styles.artworkImg, { width: artSize, height: artSize }]} resizeMode="contain" />
        ) : (
          <LinearGradient colors={[accentColor, `${accentColor}cc`]} style={[styles.artworkImg, { width: artSize, height: artSize }]}>
            <Music color="rgba(255,255,255,0.8)" size={80} />
          </LinearGradient>
        )}

        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: 24,
            overflow: 'hidden',
            opacity: glareOpacity,
            pointerEvents: 'none',
          }}
        >
          <Animated.View style={{ flex: 1, transform: [{ translateX: glareTranslateX }] }}>
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ flex: 1, width: '150%' }}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

export const Tactile3DArtwork = memo(TactileArtworkComponent);

const styles = StyleSheet.create({
  artworkWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  artworkImg: {
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  artworkShadow: {
    position: 'absolute',
    borderRadius: 24,
    opacity: 0.5,
  },
});