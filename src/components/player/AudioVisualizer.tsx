import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

type AudioVisualizerProps = {
  isPlaying: boolean;
  accentColor: string;
};

const AudioVisualizerComponent = ({ isPlaying, accentColor }: AudioVisualizerProps) => {
  const anims = useRef(Array(6).fill(0).map(() => new Animated.Value(0.2))).current;

  useEffect(() => {
    const startAnim = (anim: Animated.Value, idx: number) => {
      if (!isPlaying) return;

      Animated.sequence([
        Animated.timing(anim, {
          toValue: Math.random() * 0.85 + 0.15,
          duration: 140 + idx * 20,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0.2,
          duration: 160 + idx * 15,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished && isPlaying) startAnim(anim, idx);
      });
    };

    if (isPlaying) {
      anims.forEach((anim, i) => startAnim(anim, i));
    } else {
      anims.forEach(anim => {
        Animated.timing(anim, {
          toValue: 0.2,
          duration: 250,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [anims, isPlaying]);

  return (
    <View style={styles.visContainer}>
      {anims.map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.visBar,
            {
              backgroundColor: accentColor,
              transform: [{ scaleY: anim }],
              opacity: 0.85,
            },
          ]}
        />
      ))}
    </View>
  );
};

export const AudioVisualizer = memo(AudioVisualizerComponent);

const styles = StyleSheet.create({
  visContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2.5,
    height: 16,
  },
  visBar: {
    borderRadius: 2,
    width: 3,
    height: 16,
    backgroundColor: '#fa243c',
  },
});