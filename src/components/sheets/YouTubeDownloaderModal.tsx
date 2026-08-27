import React, { memo, useState, useCallback, useRef } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View,
  ActivityIndicator, Image, ScrollView, Clipboard, Platform
} from 'react-native';
import { BlurView } from '@react-native-community/blur';
import { Download, X, PlaySquare, Music, Check, Sparkles, AlertCircle, Terminal, RefreshCw } from 'lucide-react-native';
import { ScaleButton } from '../common/ScaleButton';
import {
  fetchYouTubeInfo,
  downloadYouTubeAudio,
  extractYouTubeVideoId,
  generateYtDlpCommand,
  YouTubeVideoInfo,
  YouTubeAudioFormat,
  AUDIO_FORMAT_PRESETS,
} from '../../services/media/youtubeDownloader';

type YouTubeDownloaderModalProps = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onDownloadComplete: (track: {
    url: string;
    title: string;
    artist: string;
    id: string;
    artwork?: string;
  }) => void;
};

const YouTubeDownloaderModalComponent = ({
  visible,
  accentColor,
  onClose,
  onDownloadComplete,
}: YouTubeDownloaderModalProps) => {
  const [url, setUrl] = useState('');
  const [isLoadingInfo, setIsLoadingInfo] = useState(false);
  const [videoInfo, setVideoInfo] = useState<YouTubeVideoInfo | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<YouTubeAudioFormat>(AUDIO_FORMAT_PRESETS[0]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadBytes, setDownloadBytes] = useState({ current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState('');
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const terminalScrollRef = useRef<ScrollView>(null);

  const appendLog = (line: string) => {
    setTerminalLogs(prev => [...prev, line]);
    setTimeout(() => terminalScrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const handlePaste = async () => {
    try {
      const text = await Clipboard.getString();
      if (text) {
        setUrl(text);
        setErrorMessage('');
      }
    } catch {}
  };

  const handleFetchInfo = useCallback(async () => {
    if (!url.trim()) {
      setErrorMessage('Please enter a YouTube video URL or ID.');
      return;
    }

    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
      setErrorMessage('Invalid YouTube URL. Please enter a valid video link.');
      return;
    }

    setIsLoadingInfo(true);
    setErrorMessage('');
    setVideoInfo(null);
    setTerminalLogs([]);

    try {
      const info = await fetchYouTubeInfo(videoId);
      setVideoInfo(info);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to fetch video information. Check connection.');
    } finally {
      setIsLoadingInfo(false);
    }
  }, [url]);

  const handleStartDownload = useCallback(async () => {
    if (!videoInfo) return;

    setIsDownloading(true);
    setDownloadProgress(0);
    setDownloadBytes({ current: 0, total: 0 });
    setErrorMessage('');
    setTerminalLogs([
      `$ ${generateYtDlpCommand(url || videoInfo.videoId, selectedFormat)}`,
      `[yt-dlp] Starting audio extraction worker...`,
    ]);

    try {
      const result = await downloadYouTubeAudio(
        videoInfo,
        selectedFormat,
        (percent, current, total) => {
          setDownloadProgress(percent);
          setDownloadBytes({ current, total });
        },
        (line) => appendLog(line)
      );

      onDownloadComplete({
        url: result.filePath,
        title: videoInfo.title,
        artist: videoInfo.artist,
        id: result.filePath,
        artwork: result.coverPath,
      });

      setTimeout(() => {
        setIsDownloading(false);
        setVideoInfo(null);
        setUrl('');
        onClose();
      }, 1200);
    } catch (err: any) {
      setIsDownloading(false);
      setErrorMessage(err?.message || 'Download failed. Please check internet connection.');
      appendLog(`[error] ${err?.message || 'Connection reset during extraction'}`);
    }
  }, [videoInfo, selectedFormat, url, onDownloadComplete, onClose]);

  if (!visible) return null;

  const generatedCommand = videoInfo ? generateYtDlpCommand(url || videoInfo.videoId, selectedFormat) : '';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        
        <View style={styles.card}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={45} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,18,0.92)' }]} />

          {/* Header */}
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
                  {isLoadingInfo ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Sparkles color="#fff" size={18} />
                      <Text style={styles.fetchBtnText}>Analyze YouTube Link</Text>
                    </>
                  )}
                </View>
              </ScaleButton>
            )}

            {/* Error Banner */}
            {errorMessage ? (
              <View style={styles.errorBox}>
                <AlertCircle color="#ff4757" size={18} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Preview Card */}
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
                    <Text style={[styles.statusBadgeText, { color: accentColor }]}>Ready to Extract</Text>
                  </View>
                </View>
              </View>
            )}

            {/* yt-dlp Generated CLI Command Badge */}
            {videoInfo && (
              <View style={styles.cliCommandBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Terminal color="#a3e635" size={13} />
                  <Text style={styles.cliCommandLabel}>GENERATED YT-DLP COMMAND</Text>
                </View>
                <Text style={styles.cliCommandText} numberOfLines={2}>{generatedCommand}</Text>
              </View>
            )}

            {/* Format Selection Chips */}
            {videoInfo && !isDownloading && (
              <View style={styles.formatSection}>
                <Text style={styles.sectionLabel}>SELECT AUDIO QUALITY</Text>
                <View style={styles.chipGrid}>
                  {AUDIO_FORMAT_PRESETS.map((fmt) => {
                    const isSelected = selectedFormat.id === fmt.id;
                    return (
                      <TouchableOpacity
                        key={fmt.id}
                        style={[
                          styles.formatChip,
                          isSelected && { borderColor: accentColor, backgroundColor: `${accentColor}18` },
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
                      Run yt-dlp Audio Grabber (.{selectedFormat.ext.toUpperCase()})
                    </Text>
                  </View>
                </ScaleButton>
              </View>
            )}

            {/* Live CLI Terminal Output & Progress Bar */}
            {isDownloading && (
              <View style={styles.progressContainer}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressStatusText}>Extracting Audio ({selectedFormat.ext.toUpperCase()})...</Text>
                  <Text style={[styles.progressPercentText, { color: accentColor }]}>{downloadProgress}%</Text>
                </View>
                
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${downloadProgress}%`, backgroundColor: accentColor },
                    ]}
                  />
                </View>

                {/* Live Console Logs Window */}
                <View style={styles.terminalWindow}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '700' }}>Terminal Output</Text>
                    <TouchableOpacity onPress={() => Clipboard.setString(terminalLogs.join('\n'))}>
                      <Text style={{ color: accentColor, fontSize: 10, fontWeight: '700' }}>Copy Logs</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView ref={terminalScrollRef} style={styles.terminalScroll}>
                    {terminalLogs.map((line, idx) => (
                      <Text key={idx} style={styles.terminalLine}>{line}</Text>
                    ))}
                  </ScrollView>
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
    padding: 18,
  },
  card: {
    width: '100%',
    maxHeight: '85%',
    borderRadius: 26,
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
    flex: 1,
  },
  previewCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  thumbBox: {
    width: 76,
    height: 76,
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
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 3,
  },
  videoArtist: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginBottom: 4,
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
  cliCommandBox: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(163,230,53,0.2)',
  },
  cliCommandLabel: {
    color: '#a3e635',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  cliCommandText: {
    color: 'rgba(255,255,255,0.7)',
    fontFamily: Platform.OS === 'android' ? 'monospace' : 'Courier',
    fontSize: 11,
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
    height: 50,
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
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  terminalWindow: {
    height: 130,
    backgroundColor: '#040804',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(163,230,53,0.25)',
  },
  terminalScroll: {
    flex: 1,
  },
  terminalLine: {
    color: '#a3e635',
    fontFamily: Platform.OS === 'android' ? 'monospace' : 'Courier',
    fontSize: 10.5,
    lineHeight: 15,
  },
});
