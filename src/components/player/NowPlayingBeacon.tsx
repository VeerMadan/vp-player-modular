import React, { memo, useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

type NowPlayingBeaconProps = {
  accentColor: string;
};

const NowPlayingBeaconComponent = ({ accentColor }: NowPlayingBeaconProps) => {
  const pulse = useRef(new Animated.Value(0)).current;
  const bars = useRef([new Animated.Value(0.35), new Animated.Value(0.7), new Animated.Value(0.5)]).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );

    const barLoops = bars.map((bar, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 120),
          Animated.timing(bar, {
            toValue: 1,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(bar, {
            toValue: 0.35,
            duration: 220,
            useNativeDriver: true,
          }),
        ])
      )
    );

    pulseLoop.start();
    barLoops.forEach(loop => loop.start());

    return () => {
      pulseLoop.stop();
      barLoops.forEach(loop => loop.stop());
    };
  }, [bars, pulse]);

  const ringScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1.35],
  });

  const ringOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0],
  });

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[
          styles.ring,
          {
            backgroundColor: accentColor,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />

      <View style={styles.pill}>
        {bars.map((bar, index) => (
          <Animated.View
            key={index}
            style={[
              styles.bar,
              {
                backgroundColor: accentColor,
                transform: [{ scaleY: bar }],
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

export const NowPlayingBeacon = memo(NowPlayingBeaconComponent);

const styles = StyleSheet.create({
  wrap: {
    width: 28,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ring: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  pill: {
    width: 24,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(10,10,16,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bar: {
    width: 2,
    height: 8,
    borderRadius: 2,
  },
});
