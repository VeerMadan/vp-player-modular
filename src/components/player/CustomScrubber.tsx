import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View, Vibration } from 'react-native';
import TrackPlayer, { useProgress } from 'react-native-track-player';
import { formatTime } from '../../utils/formatTime';

type CustomScrubberProps = {
  accentColor: string;
};

const CustomScrubberComponent = ({ accentColor }: CustomScrubberProps) => {
  const { position, duration } = useProgress(1000);
  const pos = Number.isFinite(position) ? position : 0;
  const dur = Number.isFinite(duration) && duration > 0 ? duration : Math.max(1, pos);

  const [seeking, setSeeking] = useState(false);
  const [seekRatio, setSeekRatio] = useState(0);
  const [seekTarget, setSeekTarget] = useState<number | null>(null);

  const thumbScale = useRef(new Animated.Value(1)).current;
  const trackWidthRef = useRef(0);
  const trackPageXRef = useRef(0);
  const trackRef = useRef<View>(null);
  const durRef = useRef(dur);
  const lastVibRef = useRef(0);

  durRef.current = dur;

  const ratio = seeking ? seekRatio : dur > 0 ? Math.min(1, pos / dur) : 0;
  const displaySeconds = seeking ? seekRatio * dur : pos;

  const measureTrack = useCallback(() => {
    trackRef.current?.measure((_x, _y, w, _h, pageX) => {
      trackWidthRef.current = w;
      trackPageXRef.current = pageX;
    });
  }, []);

  const ratioFromX = useCallback((absoluteX: number) => {
    const w = trackWidthRef.current;
    if (w <= 0) return 0;
    return Math.min(1, Math.max(0, (absoluteX - trackPageXRef.current) / w));
  }, []);

  useEffect(() => {
    if (seekTarget === null) return;
    if (Math.abs(pos - seekTarget) < 0.75) {
      setSeeking(false);
      setSeekTarget(null);
    }
  }, [pos, seekTarget]);

  useEffect(() => {
    if (seekTarget === null) return;
    const safety = setTimeout(() => {
      setSeeking(false);
      setSeekTarget(null);
    }, 1500);

    return () => clearTimeout(safety);
  }, [seekTarget]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (_evt, gestureState) => {
        measureTrack();
        Animated.spring(thumbScale, {
          toValue: 1.5,
          friction: 6,
          useNativeDriver: true,
        }).start();

        const startRatio = ratioFromX(gestureState.x0);
        lastVibRef.current = startRatio;
        setSeeking(true);
        setSeekRatio(startRatio);
        setSeekTarget(null);
      },
      onPanResponderMove: (_evt, gestureState) => {
        const r = ratioFromX(gestureState.moveX);
        if (Math.abs(r - lastVibRef.current) >= 0.05) {
          try {
            Vibration.vibrate(8);
          } catch {}
          lastVibRef.current = r;
        }
        setSeekRatio(r);
      },
      onPanResponderRelease: async (evt, gestureState) => {
        const touchX = gestureState.moveX || evt.nativeEvent.pageX;
        const finalRatio = ratioFromX(touchX);
        const target = finalRatio * durRef.current;

        Animated.spring(thumbScale, {
          toValue: 1,
          friction: 6,
          useNativeDriver: true,
        }).start();

        setSeekRatio(finalRatio);
        setSeekTarget(target);

        try {
          await TrackPlayer.seekTo(target);
        } catch {
          setSeeking(false);
          setSeekTarget(null);
        }
      },
    })
  ).current;

  return (
    <View style={styles.scrubberBox}>
      <View ref={trackRef} onLayout={measureTrack} style={styles.scrubberTrackHit} {...panResponder.panHandlers}>
        <View style={styles.scrubberTrackBg}>
          <View style={[styles.scrubberTrackFill, { width: `${ratio * 100}%`, backgroundColor: accentColor }]} />
          <View style={[styles.scrubberTrackGlow, { width: `${ratio * 100}%`, backgroundColor: accentColor }]} />
        </View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.scrubberThumb,
            {
              left: `${ratio * 100}%`,
              transform: [{ scale: thumbScale }],
              borderColor: accentColor,
            },
          ]}
        />
      </View>

      <View style={styles.scrubberTimes}>
        <Text style={styles.scrubberTime}>{formatTime(displaySeconds)}</Text>
        <Text style={styles.scrubberTime}>
          {duration > 0 ? `-${formatTime(Math.max(0, dur - displaySeconds))}` : '--:--'}
        </Text>
      </View>
    </View>
  );
};

export const CustomScrubber = memo(CustomScrubberComponent);

const styles = StyleSheet.create({
  scrubberBox: {
    marginBottom: 16,
  },
  scrubberTrackHit: {
    height: 36,
    justifyContent: 'center',
  },
  scrubberTrackBg: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    width: '100%',
    overflow: 'hidden',
  },
  scrubberTrackFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 3,
  },
  scrubberTrackGlow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 3,
    opacity: 0.25,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 2.5,
    top: 10.5,
    marginLeft: -7.5,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 5,
  },
  scrubberTimes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  scrubberTime: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});