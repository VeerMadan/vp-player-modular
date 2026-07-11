import React, { memo, useRef } from 'react';
import { Animated, Pressable } from 'react-native';

type ScaleButtonProps = {
  onPress?: () => void;
  children: React.ReactNode;
  style?: any;
  hitSlop?: any;
  activeScale?: number;
};

const ScaleButtonComponent = ({
  onPress,
  children,
  style,
  hitSlop,
  activeScale = 0.88,
}: ScaleButtonProps) => {
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPressIn={() =>
          Animated.spring(scale, {
            toValue: activeScale,
            useNativeDriver: true,
          }).start()
        }
        onPressOut={() =>
          Animated.spring(scale, {
            toValue: 1,
            friction: 5,
            tension: 150,
            useNativeDriver: true,
          }).start()
        }
        onPress={onPress}
        hitSlop={hitSlop}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

export const ScaleButton = memo(ScaleButtonComponent);