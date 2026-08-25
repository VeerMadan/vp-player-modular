import React, { memo, useState, useCallback } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, TextInput,
  ActivityIndicator, Image, ScrollView, Clipboard
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Download, X, PlaySquare, Music, Check, Sparkles, AlertCircle, ArrowRight } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';
import {
  fetchYouTubeInfo,
  downloadYouTubeAudio,
  YouTubeVideoInfo,
  YouTubeAudioFormat,
  AVAILABLE_AUDIO_FORMATS,
} from '../../services/media/youtubeDownloader';

type YouTubeDownloaderModalProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onDownloadComplete: (track: { url: string; title: string; artist: string; id: string; artwork?: string }) => void;
};

const YouTubeDownloaderModalComponent = ({
  visible,
  accentColor,
  onClose,
  onDownloadComplete,
}: YouTubeDownloaderModalProps) => {
  const [url, setUrl] = useState('');
  const [isFetchingInfo, setIsFetchingInfo] = useState(false);
  const [videoInfo, setVideoInfo] = useState<YouTubeVideoInfo | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<YouTubeAudioFormat>(AVAILABLE_AUDIO_FORMATS[0]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handlePaste = useCallback(async () => {
    try {
      const text = await Clipboard.getString();
      if (text) {
        setUrl(text.trim());
        setErrorMessage('');
      }
    } catch {}
  }, []);

  const handleFetchInfo = useCallback(async () => {
    if (!url.trim()) {
      setErrorMessage('Please enter or paste a valid YouTube link');
      return;
    }

    setIsFetchingInfo(true);
    setErrorMessage('');
    setVideoInfo(null);
    setStatusMessage('Analyzing audio streams & format tags...');

    try {
      const info = await fetchYouTubeInfo(url.trim());
      if (!info) {
        setErrorMessage('Could not find YouTube video. Check URL.');
      } else {
        setVideoInfo(info);
        setStatusMessage('');
      }
    } catch (e) {
      setErrorMessage('Failed to fetch YouTube info. Please try again.');
    } finally {
      setIsFetchingInfo(false);
    }
  }, [url]);

  const handleStartDownload = useCallback(async () => {
    if (!videoInfo) return;

    setIsDownloading(true);
    setDownloadPercent(0);
    setStatusMessage('Downloading highest quality audio stream...');
    setErrorMessage('');

    try {
      const result = await downloadYouTubeAudio(
        videoInfo,
        selectedFormat,
        (percent) => {
          setDownloadPercent(percent);
          setStatusMessage(`Downloading audio (${percent}%)...`);
        }
      );

      setStatusMessage('Download complete! Adding to VP Player Downloads...');

      onDownloadComplete({
        url: result.filePath,
        id: result.filePath,
        title: videoInfo.title,
        artist: videoInfo.artist,
        artwork: result.coverPath,
      });

      setTimeout(() => {
        setIsDownloading(false);
        setVideoInfo(null);
        setUrl('');
        onClose();
      }, 1000);
    } catch (err: any) {
      setIsDownloading(false);
      setErrorMessage(err?.message || 'Download failed. Please check internet connection.');
    }
  }, [videoInfo, selectedFormat, onDownloadComplete, onClose]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.88)' }]} />

          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.headerIconBox, { backgroundColor: `${accentColor}20` }]}>
                <PlaySquare color={accentColor} size={20} />
              </View>
              <Text style={styles.headerTitle}>YOUTUBE AUDIO GRABBER</Text>
            </View>
            <ScaleButton onPress={onClose}>
              <View style={styles.closeBtn}>
                <X color="rgba(255,255,255,0.7)" size={18} />
              </View>
            </ScaleButton>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Link Input Row */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.urlInput}
                placeholder="Paste YouTube Link or Video URL..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={url}
                onChangeText={(t) => { setUrl(t); setErrorMessage(''); }}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <ScaleButton onPress={handlePaste}>
                <View style={[styles.pasteBtn, { backgroundColor: `${accentColor}25` }]}>
                  <Text style={[styles.pasteBtnText, { color: accentColor }]}>Paste</Text>
                </View>
              </ScaleButton>
            </View>

            {/* Fetch Info Button */}
            {!videoInfo && !isDownloading && (
              <ScaleButton onPress={handleFetchInfo}>
                <View style={[styles.fetchBtn, { backgroundColor: accentColor }]}>
                  {isFetchingInfo ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Sparkles color="#fff" size={18} />
                      <Text style={styles.fetchBtnText}>Fetch Audio Formats & Info</Text>
                    </>
                  )}
                </View>
              </ScaleButton>
            )}

            {/* Error Display */}
            {errorMessage ? (
              <View style={styles.errorBox}>
                <AlertCircle color="#ff4757" size={16} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Video Info Preview */}
            {videoInfo && (
              <View style={styles.previewCard}>
                <View style={styles.thumbBox}>
                  <Image source={{ uri: videoInfo.thumbnailUrl }} style={styles.thumbImg} resizeMode="cover" />
                </View>
                <View style={styles.infoTexts}>
                  <Text style={styles.videoTitle} numberOfLines={2}>{videoInfo.title}</Text>
                  <Text style={styles.videoArtist} numberOfLines={1}>{videoInfo.artist}</Text>
                  <View style={styles.statusBadge}>
                    <Music color={accentColor} size={12} />
                    <Text style={[styles.statusBadgeText, { color: accentColor }]}>Audio Stream Available</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Format Selection Chips */}
            {videoInfo && !isDownloading && (
              <View style={styles.formatSection}>
                <Text style={styles.sectionLabel}>SELECT AUDIO FORMAT & BITRATE</Text>
                <View style={styles.chipGrid}>
                  {AVAILABLE_AUDIO_FORMATS.map((fmt) => {
                    const isSelected = selectedFormat.formatId === fmt.formatId;
                    return (
                      <TouchableOpacity
                        key={fmt.formatId}
                        style={[
                          styles.formatChip,
                          isSelected && { backgroundColor: `${accentColor}25`, borderColor: accentColor },
                        ]}
                        onPress={() => setSelectedFormat(fmt)}
                        activeOpacity={0.7}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.chipTitle, isSelected && { color: accentColor }]} numberOfLines={1}>
                            {fmt.label}
                          </Text>
                          <Text style={styles.chipExt} numberOfLines={1}>Format: .{fmt.ext.toUpperCase()} • {fmt.bitrateKbps} kbps</Text>
                        </View>
                        {isSelected && <Check color={accentColor} size={16} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Download Button */}
                <ScaleButton onPress={handleStartDownload}>
                  <View style={[styles.downloadBtn, { backgroundColor: accentColor }]}>
                    <Download color="#fff" size={18} />
                    <Text style={styles.downloadBtnText} numberOfLines={1}>
                      Download Audio (.{selectedFormat.ext.toUpperCase()})
                    </Text>
                  </View>
                </ScaleButton>
              </View>
            )}

            {/* Live Download Progress */}
            {isDownloading && (
              <View style={styles.progressContainer}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressStatusText}>{statusMessage}</Text>
                  <Text style={[styles.progressPercentText, { color: accentColor }]}>{downloadPercent}%</Text>
                </View>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${downloadPercent}%`, backgroundColor: accentColor }]} />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

export const YouTubeDownloaderModal = memo(YouTubeDownloaderModalComponent);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxHeight: '85%',
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    maxHeight: 480,
  },
  inputContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  urlInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  pasteBtn: {
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pasteBtnText: {
    fontWeight: '700',
    fontSize: 13,
  },
  fetchBtn: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  fetchBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,71,87,0.15)',
    padding: 10,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  errorText: {
    color: '#ff4757',
    fontSize: 13,
    fontWeight: '500',
  },
  previewCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  thumbBox: {
    width: 80,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  infoTexts: {
    flex: 1,
    justifyContent: 'center',
  },
  videoTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  videoArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    marginBottom: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  formatSection: {
    marginBottom: 10,
  },
  sectionLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  chipGrid: {
    gap: 8,
    marginBottom: 14,
  },
  formatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  chipTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  chipExt: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
  },
  downloadBtn: {
    flexDirection: 'row',
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  downloadBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  progressContainer: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    padding: 14,
    borderRadius: 16,
    marginVertical: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressStatusText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  progressPercentText: {
    fontSize: 14,
    fontWeight: '800',
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
});
