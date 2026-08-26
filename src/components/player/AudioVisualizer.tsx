import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

type AudioVisualizerProps = {
  isPlaying: boolean;
  accentColor: string;
};

const AudioVisualizerComponent = ({ isPlaying, accentColor }: AudioVisualizerProps) => {
  const anims = useRef(
    [0.35, 0.75, 0.95, 0.6, 0.85, 0.4].map(v => new Animated.Value(v))
  ).current;

  const loopRefs = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    if (isPlaying) {
      const speeds = [320, 480, 390, 520, 360, 440];
      const peaks = [0.85, 1.0, 0.9, 0.95, 0.8, 0.7];

      loopRefs.current = anims.map((anim, i) => {
        const loop = Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: peaks[i],
              duration: speeds[i] / 2,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0.2,
              duration: speeds[i] / 2,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ])
        );
        loop.start();
        return loop;
      });
    } else {
      loopRefs.current.forEach(l => l.stop());
      anims.forEach(anim => {
        Animated.timing(anim, {
          toValue: 0.2,
          duration: 200,
          useNativeDriver: true,
        }).start();
      });
    }

    return () => {
      loopRefs.current.forEach(l => l.stop());
    };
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
              opacity: 0.88,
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
  },
});