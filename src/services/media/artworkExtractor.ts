import RNFS from 'react-native-fs';
import * as ScopedStorage from 'react-native-scoped-storage';
import { Buffer } from 'buffer';
import {
  findOpusHeaderPackets,
  parseOpusTags,
  parseID3v2,
  parseMp4Atoms,
  parseRiffInfo,
  extractUniversalArtwork,
  cleanTrackFilename,
  ParsedAudioMetadata,
} from '../../utils/byteParsers';

// Read 384KB to allow larger high-res JPEGs without freezing the JS thread
const HEADER_READ_BYTES = 384 * 1024;

const inMemoryCoverCache = new Map<string, string>();

const generateStableHash = (str: string): string => {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
};

export const extractMetadata = async (
  uri: string,
  fileName?: string
): Promise<{ coverUri: string | null; title?: string; artist?: string; album?: string }> => {
  if (inMemoryCoverCache.has(uri)) {
    return { coverUri: inMemoryCoverCache.get(uri)! };
  }

  const stableId = generateStableHash(uri);
  const jpgCachedPath = `${RNFS.DocumentDirectoryPath}/art_${stableId}.jpg`;
  const pngCachedPath = `${RNFS.DocumentDirectoryPath}/art_${stableId}.png`;

  let cachedCoverUri: string | null = null;
  try {
    if (await RNFS.exists(jpgCachedPath)) {
      cachedCoverUri = `file://${jpgCachedPath}`;
      inMemoryCoverCache.set(uri, cachedCoverUri);
    } else if (await RNFS.exists(pngCachedPath)) {
      cachedCoverUri = `file://${pngCachedPath}`;
      inMemoryCoverCache.set(uri, cachedCoverUri);
    }
  } catch {}

  let tempPath: string | null = null;

  try {
    let bytes: Buffer | null = null;
    let endBytes: Buffer | null = null;

    if (uri.startsWith('content://')) {
      tempPath = `${RNFS.CachesDirectoryPath}/temp_${stableId}.mp3`;
      await new Promise<void>((resolve, reject) => {
        ScopedStorage.copyFile(uri, `file://${tempPath}`, () => {
          resolve();
        }).catch(reject);
      });
      
      const stat = await RNFS.stat(tempPath);
      const size = Number(stat.size);
      
      const base64Data = await RNFS.read(tempPath, Math.min(HEADER_READ_BYTES, size), 0, 'base64');
      if (base64Data) bytes = Buffer.from(base64Data, 'base64');

      // If file is large, read the last 128KB for M4A trailing atoms / ID3v1
      if (size > HEADER_READ_BYTES) {
        const tailSize = Math.min(128 * 1024, size);
        const tailOffset = size - tailSize;
        const tailBase64 = await RNFS.read(tempPath, tailSize, tailOffset, 'base64');
        if (tailBase64) endBytes = Buffer.from(tailBase64, 'base64');
      }

    } else {
      const cleanPath = decodeURIComponent(uri.replace(/^file:\/\//, ''));
      try {
        const stat = await RNFS.stat(cleanPath);
        const size = Number(stat.size);

        const base64Data = await RNFS.read(cleanPath, Math.min(HEADER_READ_BYTES, size), 0, 'base64');
        if (base64Data) bytes = Buffer.from(base64Data, 'base64');

        if (size > HEADER_READ_BYTES) {
          const tailSize = Math.min(128 * 1024, size);
          const tailOffset = size - tailSize;
          const tailBase64 = await RNFS.read(cleanPath, tailSize, tailOffset, 'base64');
          if (tailBase64) endBytes = Buffer.from(tailBase64, 'base64');
        }
      } catch {}
    }

    if (!bytes || bytes.length === 0) {
      return { coverUri: cachedCoverUri || null };
    }

    // Combine front and back bytes for thorough parsing without loading middle audio data
    const comboBytes = endBytes ? Buffer.concat([bytes, endBytes]) : bytes;

    let parsed: ParsedAudioMetadata | null = null;

    // 1. Try ID3v2 (MP3, WAV, AIFF, FLAC)
    parsed = parseID3v2(comboBytes);

    // 2. Try MP4 / M4A / AAC atoms
    if (!parsed || (!parsed.title && !parsed.picture)) {
      const mp4Meta = parseMp4Atoms(comboBytes);
      if (mp4Meta) {
        parsed = { ...parsed, ...mp4Meta };
      }
    }

    // 3. Try Opus / Ogg / FLAC Vorbis Comments
    if (!parsed || (!parsed.title && !parsed.picture)) {
      const packets = findOpusHeaderPackets(comboBytes);
      if (packets.length >= 2) {
        const opusMeta = parseOpusTags(packets[1]);
        if (opusMeta) {
          parsed = { ...parsed, ...opusMeta };
        }
      }
    }

    // 4. Try RIFF INFO Chunk (WAV)
    if (!parsed || !parsed.title) {
      const riffMeta = parseRiffInfo(comboBytes);
      if (riffMeta) {
        parsed = { ...parsed, ...riffMeta };
      }
    }

    let coverUri = cachedCoverUri;

    // 5. Save embedded picture if extracted
    if (!coverUri && parsed?.picture?.base64) {
      const isPng = parsed.picture.mime.includes('png');
      const artPath = isPng ? pngCachedPath : jpgCachedPath;
      await RNFS.writeFile(artPath, parsed.picture.base64, 'base64');
      coverUri = `file://${artPath}`;
    }

    // 6. Universal Hex Scanner fallback for raw embedded JPEG/PNG
    if (!coverUri) {
      const fallbackArt = extractUniversalArtwork(comboBytes, false);
      if (fallbackArt && fallbackArt.base64) {
        const isPng = fallbackArt.ext === 'png';
        const artPath = isPng ? pngCachedPath : jpgCachedPath;
        await RNFS.writeFile(artPath, fallbackArt.base64, 'base64');
        coverUri = `file://${artPath}`;
      }
    }

    if (coverUri) {
      inMemoryCoverCache.set(uri, coverUri);
    }

    let finalTitle = parsed?.title?.trim();
    let finalArtist = parsed?.artist?.trim();
    let finalAlbum = parsed?.album?.trim();

    if (!finalTitle || !finalArtist || finalArtist === 'Unknown Artist') {
      const nameToClean = fileName || uri.split('/').pop() || '';
      const fallbackClean = cleanTrackFilename(nameToClean);
      if (!finalTitle) finalTitle = fallbackClean.title;
      if (!finalArtist) finalArtist = fallbackClean.artist;
    }

    return {
      coverUri: coverUri || null,
      title: finalTitle,
      artist: finalArtist,
      album: finalAlbum,
    };
  } catch (error) {
    return {
      coverUri: cachedCoverUri || null,
    };
  } finally {
    if (tempPath) {
      RNFS.unlink(tempPath).catch(() => {});
    }
  }
};