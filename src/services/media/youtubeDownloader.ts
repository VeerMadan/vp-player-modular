import RNFS from 'react-native-fs';
import { cleanTrackFilename } from '../../utils/byteParsers';

export type YouTubeAudioFormat = {
  formatId: string;
  label: string;
  ext: string;
  bitrateKbps: number;
  isBest?: boolean;
};

export type YouTubeVideoInfo = {
  videoId: string;
  title: string;
  artist: string;
  durationSeconds: number;
  thumbnailUrl: string;
  formats: YouTubeAudioFormat[];
};

export const AVAILABLE_AUDIO_FORMATS: YouTubeAudioFormat[] = [
  { formatId: 'best_opus', label: 'Ultra High Quality (Opus ~160k)', ext: 'opus', bitrateKbps: 160, isBest: true },
  { formatId: 'high_m4a', label: 'High Quality (M4A/AAC 128k)', ext: 'm4a', bitrateKbps: 128 },
  { formatId: 'std_mp3', label: 'Standard (MP3 128k)', ext: 'mp3', bitrateKbps: 128 },
  { formatId: 'med_opus', label: 'Medium Quality (Opus ~70k)', ext: 'opus', bitrateKbps: 70 },
  { formatId: 'low_opus', label: 'Fast / Low Data (Opus ~50k)', ext: 'opus', bitrateKbps: 50 },
];

export function extractYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();

  // 1. Standard youtube.com/watch?v=ID or music.youtube.com/watch?v=ID
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch && watchMatch[1]) return watchMatch[1];

  // 2. Short youtu.be/ID
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch && shortMatch[1]) return shortMatch[1];

  // 3. Shorts youtube.com/shorts/ID
  const shortsMatch = trimmed.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
  if (shortsMatch && shortsMatch[1]) return shortsMatch[1];

  // 4. Raw 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  return null;
}

export async function fetchYouTubeInfo(url: string): Promise<YouTubeVideoInfo | null> {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return null;

  try {
    // Fetch video metadata via public oEmbed API
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const response = await fetch(oembedUrl);
    
    let rawTitle = 'Unknown Title';
    let author = 'Unknown Artist';

    if (response.ok) {
      const data = await response.json();
      if (data.title) rawTitle = data.title;
      if (data.author_name) author = data.author_name.replace(/ - Topic$/i, '').trim();
    }

    const { title, artist } = cleanTrackFilename(rawTitle);
    const finalArtist = artist !== 'Unknown Artist' ? artist : author;
    const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    return {
      videoId,
      title,
      artist: finalArtist,
      durationSeconds: 210, // Approx fallback
      thumbnailUrl,
      formats: AVAILABLE_AUDIO_FORMATS,
    };
  } catch (err) {
    const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    return {
      videoId,
      title: `YouTube Audio (${videoId})`,
      artist: 'YouTube',
      durationSeconds: 180,
      thumbnailUrl,
      formats: AVAILABLE_AUDIO_FORMATS,
    };
  }
}

// Download Directory: /storage/emulated/0/Download/VP Player Downloads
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

async function fetchWithTimeout(url: string, options: any = {}, timeoutMs = 7000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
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
  onProgress: (percent: number, bytesDownloaded: number, totalBytes: number) => void
): Promise<{ filePath: string; coverPath?: string }> {
  const downloadsDir = await getDownloadsFolderPath();

  // Sanitize filename
  const cleanTitle = (info.title || 'Track').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const cleanArtist = (info.artist || 'Artist').replace(/[/\\?%*:|"<>]/g, '_').trim();
  const fileName = `${cleanArtist} - ${cleanTitle}.${selectedFormat.ext}`;
  const targetFilePath = `${downloadsDir}/${fileName}`;

  // 1. Download & cache thumbnail cover
  let localCoverPath: string | undefined;
  try {
    const coverName = `cover_${info.videoId}.jpg`;
    const coverDest = `${RNFS.DocumentDirectoryPath}/${coverName}`;
    await RNFS.downloadFile({
      fromUrl: info.thumbnailUrl,
      toFile: coverDest,
    }).promise;
    localCoverPath = `file://${coverDest}`;
  } catch {}

  // 2. Stream Resolver with multi-endpoint fallback
  let audioDownloadUrl: string | null = null;

  // Endpoint 1: Cobalt API
  try {
    const cobaltRes = await fetchWithTimeout('https://api.cobalt.tools/api/json', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: `https://www.youtube.com/watch?v=${info.videoId}`,
        isAudioOnly: true,
        aFormat: selectedFormat.ext === 'opus' ? 'opus' : selectedFormat.ext === 'm4a' ? 'aac' : 'mp3',
      }),
    }, 6000);

    if (cobaltRes.ok) {
      const data = await cobaltRes.json();
      if (data.url && typeof data.url === 'string') {
        audioDownloadUrl = data.url;
      }
    }
  } catch {}

  // Endpoint 2: Piped API
  if (!audioDownloadUrl) {
    const pipedInstances = [
      'https://pipedapi.kavin.rocks',
      'https://api.piped.privacy.com.de',
      'https://piped-api.lunar.icu',
    ];

    for (const inst of pipedInstances) {
      try {
        const pipedRes = await fetchWithTimeout(`${inst}/streams/${info.videoId}`, {}, 5000);
        if (pipedRes.ok) {
          const pData = await pipedRes.json();
          const audioStreams = pData.audioStreams || [];
          if (audioStreams.length > 0) {
            audioDownloadUrl = audioStreams[0].url;
            break;
          }
        }
      } catch {}
    }
  }

  // Endpoint 3: Direct Stream Proxy fallback
  if (!audioDownloadUrl || typeof audioDownloadUrl !== 'string' || !audioDownloadUrl.startsWith('http')) {
    audioDownloadUrl = `https://invidious.snopyta.org/latest_version?id=${info.videoId}&itag=140`;
  }

  // 3. Perform file download with progress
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
    throw new Error(`Download failed with status: ${downloadResult.statusCode}`);
  }

  return {
    filePath: `file://${targetFilePath}`,
    coverPath: localCoverPath,
  };
}
