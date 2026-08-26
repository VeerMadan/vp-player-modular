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

// Read only 128KB max to prevent JS thread freezing. Over 95% of cover arts fit within 128KB.
const HEADER_READ_BYTES = 128 * 1024;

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

    if (uri.startsWith('content://')) {
      // For ScopedStorage content URIs, copy to a temp file first.
      // Do NOT read base64 directly from `readFile` as it loads the entire file (e.g. 10MB) into memory, freezing JS!
      tempPath = `${RNFS.CachesDirectoryPath}/temp_${stableId}.mp3`;
      await new Promise<void>((resolve, reject) => {
        ScopedStorage.copyFile(uri, `file://${tempPath}`, () => {
          resolve();
        }).catch(reject);
      });
      const base64Data = await RNFS.read(tempPath, HEADER_READ_BYTES, 0, 'base64');
      if (base64Data) {
        bytes = Buffer.from(base64Data, 'base64');
      }
    } else {
      // Direct Filesystem Read (Only 128KB!)
      const cleanPath = decodeURIComponent(uri.replace(/^file:\/\//, ''));
      try {
        const base64Data = await RNFS.read(cleanPath, HEADER_READ_BYTES, 0, 'base64');
        if (base64Data) {
          bytes = Buffer.from(base64Data, 'base64');
        }
      } catch {}
    }

    if (!bytes || bytes.length === 0) {
      return { coverUri: cachedCoverUri || null };
    }

    let parsed: ParsedAudioMetadata | null = null;

    // 1. Try ID3v2 (MP3, WAV, AIFF, FLAC)
    parsed = parseID3v2(bytes);

    // 2. Try MP4 / M4A / AAC atoms
    if (!parsed || (!parsed.title && !parsed.picture)) {
      const mp4Meta = parseMp4Atoms(bytes);
      if (mp4Meta) {
        parsed = { ...parsed, ...mp4Meta };
      }
    }

    // 3. Try Opus / Ogg / FLAC Vorbis Comments
    if (!parsed || (!parsed.title && !parsed.picture)) {
      const packets = findOpusHeaderPackets(bytes);
      if (packets.length >= 2) {
        const opusMeta = parseOpusTags(packets[1]);
        if (opusMeta) {
          parsed = { ...parsed, ...opusMeta };
        }
      }
    }

    // 4. Try RIFF INFO Chunk (WAV)
    if (!parsed || !parsed.title) {
      const riffMeta = parseRiffInfo(bytes);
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
      const fallbackArt = extractUniversalArtwork(bytes, false);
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