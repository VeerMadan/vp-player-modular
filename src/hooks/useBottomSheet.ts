import { useCallback, useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing } from 'react-native';

const SCREEN_HEIGHT = Dimensions.get('window').height;

export function useBottomSheet(visible: boolean, onClose: () => void) {
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(translateY, {
        toValue: 0,
        friction: 9,
        tension: 65,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, translateY]);

  const close = useCallback(() => {
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(onClose);
  }, [onClose, translateY]);

  return {
    translateY,
    close,
  };
}