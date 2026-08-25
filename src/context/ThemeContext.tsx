import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';

const STORAGE_KEYS = {
  accent: 'vp_player_accent_v6',
  pauseOnInterrupt: 'vp_player_pause_on_interrupt_v6',
};

export const ACCENT_PALETTE = [
  { name: 'Crimson', color: '#fa243c' },
  { name: 'Cyan', color: '#00e5ff' },
  { name: 'Violet', color: '#a855f7' },
  { name: 'Lime', color: '#a3e635' },
  { name: 'Amber', color: '#fbbf24' },
  { name: 'Rose', color: '#fb7185' },
  { name: 'Sky', color: '#38bdf8' },
  { name: 'Emerald', color: '#34d399' },
];

type ThemeContextType = {
  accentColor: string;
  setAccentColor: (color: string) => void;
  pauseOnInterrupt: boolean;
  setPauseOnInterrupt: (value: boolean | ((prev: boolean) => boolean)) => void;
  cacheSizeMB: string;
  clearArtworkCache: () => Promise<void>;
  calculateCacheSize: () => Promise<void>;
  showIntro: boolean;
  setShowIntro: (show: boolean) => void;
};

const ThemeContext = createContext<ThemeContextType | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accentColor, setAccentColorState] = useState<string>('#fa243c');
  const [pauseOnInterrupt, setPauseOnInterruptState] = useState<boolean>(true);
  const [cacheSizeMB, setCacheSizeMB] = useState<string>('0.00');
  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        const [savedAccent, savedPause] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.accent),
          AsyncStorage.getItem(STORAGE_KEYS.pauseOnInterrupt),
        ]);
        if (savedAccent) setAccentColorState(savedAccent);
        if (savedPause !== null) setPauseOnInterruptState(savedPause === 'true');
      } catch {}
      finally {
        setIsLoaded(true);
      }
    })();
  }, []);

  const setAccentColor = useCallback((color: string) => {
    setAccentColorState(color);
    AsyncStorage.setItem(STORAGE_KEYS.accent, color).catch(() => {});
  }, []);

  const setPauseOnInterrupt = useCallback((value: boolean | ((prev: boolean) => boolean)) => {
    setPauseOnInterruptState(prev => {
      const next = typeof value === 'function' ? value(prev) : value;
      AsyncStorage.setItem(STORAGE_KEYS.pauseOnInterrupt, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const calculateCacheSize = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
      let totalBytes = 0;
      files.forEach(f => {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) {
          totalBytes += Number(f.size);
        }
      });
      setCacheSizeMB((totalBytes / (1024 * 1024)).toFixed(2));
    } catch {}
  }, []);

  const clearArtworkCache = useCallback(async () => {
    try {
      const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
      for (const f of files) {
        if (f.name.startsWith('art_') || f.name.startsWith('cover_')) {
          await RNFS.unlink(f.path).catch(() => {});
        }
      }
      calculateCacheSize();
    } catch {}
  }, [calculateCacheSize]);

  useEffect(() => {
    if (isLoaded) {
      calculateCacheSize();
    }
  }, [isLoaded, calculateCacheSize]);

  return (
    <ThemeContext.Provider
      value={{
        accentColor,
        setAccentColor,
        pauseOnInterrupt,
        setPauseOnInterrupt,
        cacheSizeMB,
        clearArtworkCache,
        calculateCacheSize,
        showIntro,
        setShowIntro,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
