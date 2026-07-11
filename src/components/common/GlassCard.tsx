import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurView } from '@react-native-community/blur';

type GlassCardProps = {
  children: React.ReactNode;
  style?: any;
};

const GlassCardComponent = ({ children, style }: GlassCardProps) => {
  return (
    <View style={[styles.glassCard, style]}>
      <BlurView
        style={StyleSheet.absoluteFill}
        blurType="dark"
        blurAmount={30}
        reducedTransparencyFallbackColor="#121216"
      />
      <View style={[StyleSheet.absoluteFill, styles.overlay]} />
      {children}
    </View>
  );
};

export const GlassCard = memo(GlassCardComponent);

const styles = StyleSheet.create({
  glassCard: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  overlay: {
    backgroundColor: 'rgba(18,18,24,0.55)',
  },
});