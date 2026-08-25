import React, { memo, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, PanResponder, StyleSheet, View } from 'react-native';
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
          duration: 3500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 3500,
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

        if (dx < -50 || (dx < -25 && vx < -0.4)) {
          if (onSwipeLeft) onSwipeLeft();
        } else if (dx > 50 || (dx > 25 && vx > 0.4)) {
          if (onSwipeRight) onSwipeRight();
        }

        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          friction: 7,
          tension: 50,
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  const rotateX = pan.y.interpolate({
    inputRange: [-150, 150],
    outputRange: ['8deg', '-8deg'],
    extrapolate: 'clamp',
  });
  const rotateY = pan.x.interpolate({
    inputRange: [-150, 150],
    outputRange: ['-8deg', '8deg'],
    extrapolate: 'clamp',
  });
  const translateX = pan.x.interpolate({
    inputRange: [-200, 200],
    outputRange: [-50, 50],
    extrapolate: 'clamp',
  });
  const translateYFloat = floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
  const artSize = Math.min(width - 48, 360);

  return (
    <Animated.View style={[styles.artworkWrap, { transform: [{ translateY: translateYFloat }] }]}>
      <Animated.View
        style={[
          styles.cardContainer,
          {
            width: artSize,
            height: artSize,
            transform: [
              { perspective: 1000 },
              { translateX },
              { rotateX },
              { rotateY },
            ],
          },
        ]}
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
    paddingVertical: 12,
  },
  cardContainer: {
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.6,
    shadowRadius: 28,
    elevation: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  artworkImg: {
    borderRadius: 24,
    overflow: 'hidden',
  },
});