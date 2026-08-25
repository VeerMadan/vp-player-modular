import React, { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Music } from 'lucide-react-native';

type ArtworkImageProps = {
  uri?: string | null;
  accentColor: string;
  size?: number | string;
  borderRadius?: number;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'repeat' | 'center';
  style?: any;
};

const ArtworkImageComponent = ({
  uri,
  accentColor,
  size = '100%',
  borderRadius = 16,
  resizeMode = 'cover',
  style,
}: ArtworkImageProps) => {
  const dimensionStyle = typeof size === 'number' ? { width: size, height: size } : { width: size, height: size };
  const iconSize = Math.max(20, typeof size === 'number' ? size * 0.28 : 28);

  if (!uri) {
    // Plain View + solid color, not LinearGradient. This matches the
    // pre-refactor pattern that was proven to render correctly — if a
    // LinearGradient/SVG child-compositing issue is why the Music icon
    // stopped showing (colored box rendering, icon not), this removes
    // that dependency from the path entirely.
    return (
      <View style={[styles.placeholder, dimensionStyle, { borderRadius, backgroundColor: accentColor }, style]}>
        <Music color="rgba(255,255,255,0.78)" size={iconSize} />
      </View>
    );
  }

  return (
    <View style={[dimensionStyle, { borderRadius, overflow: 'hidden' }, style]}>
      <Image
        key={uri}
        source={{ uri }}
        style={styles.image}
        resizeMode={resizeMode}
      />
    </View>
  );
};

export const ArtworkImage = memo(ArtworkImageComponent);

const styles = StyleSheet.create({
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});