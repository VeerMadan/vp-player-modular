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
  const iconSize = Math.max(22, typeof size === 'number' ? size * 0.28 : 28);

  if (!uri) {
    return (
      <View
        style={[
          styles.placeholder,
          dimensionStyle,
          {
            borderRadius,
            backgroundColor: '#12121a',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.08)',
          },
          style,
        ]}
      >
        <Music color={`${accentColor}99`} size={iconSize} />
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