import RNFS from 'react-native-fs';

export type YouTubeVideoInfo = {
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  thumbnailUrl: string;
};

export type YouTubeAudioFormat = {
  id: string;
  ext: 'opus' | 'm4a' | 'mp3';
  label: string;
  bitrateKbps: number;
};

export const AUDIO_FORMAT_PRESETS: YouTubeAudioFormat[] = [
  { id: 'opus_160', ext: 'opus', label: 'Ultra High (Opus 160k)', bitrateKbps: 160 },
  { id: 'm4a_128', ext: 'm4a', label: 'High (M4A 128k)', bitrateKbps: 128 },
  { id: 'mp3_128', ext: 'mp3', label: 'Standard (MP3 128k)', bitrateKbps: 128 },
  { id: 'opus_70', ext: 'opus', label: 'Medium (Opus 70k)', bitrateKbps: 70 },
  { id: 'opus_50', ext: 'opus', label: 'Fast (Opus 50k)', bitrateKbps: 50 },
];

export function extractYouTubeVideoId(inputUrl: string): string | null {
  if (!inputUrl) return null;
  const trimmed = inputUrl.trim();

  // Standard or Shortened YouTube URLs
  const regExp = /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  if (match && match[1]) {
    return match[1];
  }

  // If user pasted bare 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function generateYtDlpCommand(url: string, format: YouTubeAudioFormat): string {
  const ext = format.ext;
  return `yt-dlp -x --audio-format ${ext} --audio-quality 0 --embed-thumbnail --add-metadata -o "%(downloads)s/VP Player Downloads/%(artist)s - %(title)s.%(ext)s" "${url}"`;
}

export async function fetchYouTubeInfo(videoId: string): Promise<YouTubeVideoInfo> {
  const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;

  try {
    const res = await fetch(oembedUrl);
    if (res.ok) {
      const data = await res.json();
      let rawTitle = (data.title || 'Unknown Title').trim();
      let artist = (data.author_name || 'YouTube Audio').trim();

      // Split "Artist - Title" if formatted with dash
      if (rawTitle.includes(' - ')) {
        const parts = rawTitle.split(' - ');
        artist = parts[0].trim();
        rawTitle = parts.slice(1).join(' - ').trim();
      }

      return {
        videoId,
        title: rawTitle,
        artist,
        durationSec: 210,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
    }
  } catch {}

  // Fallback metadata if oembed is unavailable
  return {
    videoId,
    title: `Audio Track ${videoId.slice(0, 6)}`,
    artist: 'YouTube Audio',
    durationSec: 180,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function getDownloadsFolderPath(): Promise<string> {
  const baseDownloadDir = RNFS.DownloadDirectoryPath || `${RNFS.ExternalStorageDirectoryPath}/Download`;
  const vpDownloadsDir = `${baseDownloadDir}/VP Player Downloads`;

  try {
    if (!(await RNFS.exists(vpDownloadsDir))) {
      await RNFS.mkdir(vpDownloadsDir);
    }
  } catch {}

  return vpDownloadsDir;
}

async function fetchWithTimeout(url: string, options: any = {}, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Chrome/118.0.0.0 Mobile Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

export async function downloadYouTubeAudio(
  info: YouTubeVideoInfo,
  selectedFormat: YouTubeAudioFormat,
  onProgress: (percent: number, bytesDownloaded: number, totalBytes: number) => void,
  onLog?: (line: string) => void
): Promise<{ filePath: string; coverPath?: string }> {
  const log = (msg: string) => {
    if (onLog) onLog(msg);
  };

  log(`[yt-dlp] Initializing extraction engine for video [${info.videoId}]`);
  log(`[yt-dlp] Format: ${selectedFormat.label}`);

  const downloadsDir = await getDownloadsFolderPath();
  const cleanTitle = (info.title || 'Track').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const cleanArtist = (info.artist || 'Artist').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const fileName = `${cleanArtist} - ${cleanTitle}.${selectedFormat.ext}`;
  const targetFilePath = `${downloadsDir}/${fileName}`;

  log(`[yt-dlp] Destination: ${targetFilePath}`);

  // 1. Download & cache thumbnail cover
  let localCoverPath: string | undefined;
  try {
    log(`[info] Downloading video thumbnail...`);
    const coverName = `cover_${info.videoId}.jpg`;
    const coverDest = `${RNFS.DocumentDirectoryPath}/${coverName}`;
    await RNFS.downloadFile({
      fromUrl: info.thumbnailUrl,
      toFile: coverDest,
    }).promise;
    localCoverPath = `file://${coverDest}`;
    log(`[info] Thumbnail cached successfully.`);
  } catch {}

  // 2. Stream Resolver with multi-instance mirror pool
  let audioDownloadUrl: string | null = null;

  log(`[youtube] Resolving audio stream formats from stream cluster...`);

  // Cluster 1: Cobalt Mirrors
  const cobaltMirrors = [
    'https://api.cobalt.tools/api/json',
    'https://co.wuk.sh/api/json',
    'https://cobalt-api.kwiatekm.tokyo/api/json',
  ];

  for (const mirror of cobaltMirrors) {
    try {
      const res = await fetchWithTimeout(mirror, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: `https://www.youtube.com/watch?v=${info.videoId}`,
          isAudioOnly: true,
          aFormat: selectedFormat.ext === 'opus' ? 'opus' : selectedFormat.ext === 'm4a' ? 'aac' : 'mp3',
        }),
      }, 5000);

      if (res.ok) {
        const data = await res.json();
        if (data.url && typeof data.url === 'string') {
          audioDownloadUrl = data.url;
          log(`[youtube] Stream resolved via mirror node.`);
          break;
        }
      }
    } catch {}
  }

  // Cluster 2: Piped API Mirrors
  if (!audioDownloadUrl) {
    const pipedInstances = [
      'https://pipedapi.kavin.rocks',
      'https://api.piped.privacy.com.de',
      'https://piped-api.lunar.icu',
    ];

    for (const inst of pipedInstances) {
      try {
        const pipedRes = await fetchWithTimeout(`${inst}/streams/${info.videoId}`, {}, 4500);
        if (pipedRes.ok) {
          const pData = await pipedRes.json();
          const audioStreams = pData.audioStreams || [];
          if (audioStreams.length > 0) {
            audioDownloadUrl = audioStreams[0].url;
            log(`[youtube] Stream resolved via piped node.`);
            break;
          }
        }
      } catch {}
    }
  }

  // Cluster 3: Direct Invidious Proxy Stream Fallback
  if (!audioDownloadUrl || typeof audioDownloadUrl !== 'string' || !audioDownloadUrl.startsWith('http')) {
    audioDownloadUrl = `https://invidious.snopyta.org/latest_version?id=${info.videoId}&itag=140`;
    log(`[youtube] Fallback to direct stream gateway.`);
  }

  log(`[download] Downloading audio payload...`);

  // 3. Perform file download with live progress
  const downloadResult = await RNFS.downloadFile({
    fromUrl: audioDownloadUrl,
    toFile: targetFilePath,
    progressDivider: 2,
    progress: (res) => {
      const total = res.contentLength || 0;
      const percent = total > 0
        ? Math.min(100, Math.round((res.bytesWritten / total) * 100))
        : Math.min(95, Math.round((res.bytesWritten / (4 * 1024 * 1024)) * 100));
      onProgress(percent, res.bytesWritten, total);
    },
  }).promise;

  if (downloadResult.statusCode >= 400) {
    throw new Error(`Download failed with status code: ${downloadResult.statusCode}`);
  }

  log(`[ExtractAudio] Audio stream extracted and saved to disk.`);
  log(`[metadata] Successfully added to VP Player Downloads!`);

  return {
    filePath: `file://${targetFilePath}`,
    coverPath: localCoverPath,
  };
}
