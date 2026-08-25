import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

type AmbientGlowProps = {
  accentColor: string;
  strong?: boolean;
};

const AmbientGlowComponent = ({ accentColor, strong = false }: AmbientGlowProps) => {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[
          `${accentColor}${strong ? '14' : '0E'}`,
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0)',
          `${accentColor}${strong ? '10' : '08'}`,
        ]}
        locations={[0, 0.2, 0.75, 1]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.fill}
      />

      <LinearGradient
        colors={['rgba(255,255,255,0.018)', 'rgba(0,0,0,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.fill}
      />
    </View>
  );
};

export const AmbientGlow = memo(AmbientGlowComponent);

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
  },
});