import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, PanResponder, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { ArtworkImage } from '../common/ArtworkImage';

type TactileArtworkProps = {
  artUri?: string | null;
  accentColor: string;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
};

const { width } = Dimensions.get('window');

const TactileArtworkComponent = ({
  artUri,
  accentColor,
  onSwipeLeft,
  onSwipeRight,
}: TactileArtworkProps) => {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 4000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 4000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [floatAnim]);

  const swipeResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, gesture) => {
        const { dx, vx } = gesture;

        // Swiped Left (dx < -50 or fast flick) -> Next Track
        if (dx < -50 || (dx < -25 && vx < -0.4)) {
          if (onSwipeLeft) onSwipeLeft();
        }
        // Swiped Right (dx > 50 or fast flick) -> Previous Track
        else if (dx > 50 || (dx > 25 && vx > 0.4)) {
          if (onSwipeRight) onSwipeRight();
        }

        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 6,
          tension: 45,
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  const rotateX = pan.y.interpolate({
    inputRange: [-150, 150],
    outputRange: ['10deg', '-10deg'],
    extrapolate: 'clamp',
  });
  const rotateY = pan.x.interpolate({
    inputRange: [-150, 150],
    outputRange: ['-10deg', '10deg'],
    extrapolate: 'clamp',
  });
  const translateX = pan.x.interpolate({
    inputRange: [-200, 200],
    outputRange: [-60, 60],
    extrapolate: 'clamp',
  });
  const translateYFloat = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const shadowOpacity = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.65] });
  const artSize = width * 0.82;

  return (
    <Animated.View style={[styles.artworkWrap, { transform: [{ translateY: translateYFloat }] }]}>
      <Animated.View
        style={[
          styles.artworkShadow,
          {
            width: artSize,
            height: artSize,
            backgroundColor: accentColor,
            opacity: shadowOpacity,
            transform: [{ scale: 1.06 }],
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
          transform: [
            { perspective: 900 },
            { translateX },
            { rotateX },
            { rotateY },
          ],
        }}
        {...swipeResponder.panHandlers}
      >
        <ArtworkImage
          uri={artUri}
          accentColor={accentColor}
          size={artSize}
          borderRadius={24}
          resizeMode="cover"
          style={styles.artworkImg}
        />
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