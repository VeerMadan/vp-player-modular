import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

type MountRevealProps = {
  children: React.ReactNode;
  delay?: number;
};

const MountRevealComponent = ({ children, delay = 0 }: MountRevealProps) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 350,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        friction: 7,
        tension: 60,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>;
};

export const MountReveal = memo(MountRevealComponent);