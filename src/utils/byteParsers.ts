import { Buffer } from 'buffer';

export type ParsedAudioMetadata = {
  title?: string;
  artist?: string;
  album?: string;
  picture?: {
    mime: string;
    base64: string;
  } | null;
};

const concatBytes = (chunks: Uint8Array[]): Uint8Array => {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
};

const readU32LE = (b: Uint8Array, o: number): number =>
  ((b[o]) | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

const readU32BE = (b: Uint8Array, o: number): number =>
  ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | (b[o + 3])) >>> 0;

const readSyncSafeU32 = (b: Uint8Array, o: number): number =>
  (((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f)) >>> 0;

// ── 1. OPUS / OGG / VORBIS PARSERS ──

export function findOpusHeaderPackets(bytes: Uint8Array): Uint8Array[] {
  let offset = 0;
  const packets: Uint8Array[] = [];
  let current: Uint8Array[] = [];

  while (offset + 27 <= bytes.length) {
    if (
      bytes[offset] !== 0x4f || // 'O'
      bytes[offset + 1] !== 0x67 || // 'g'
      bytes[offset + 2] !== 0x67 || // 'g'
      bytes[offset + 3] !== 0x53 // 'S'
    ) {
      break;
    }

    const numSegments = bytes[offset + 26];
    if (offset + 27 + numSegments > bytes.length) break;

    const segTable = bytes.slice(offset + 27, offset + 27 + numSegments);
    let pos = offset + 27 + numSegments;

    for (let i = 0; i < segTable.length; i++) {
      const segLen = segTable[i];
      if (pos + segLen > bytes.length) break;
      current.push(bytes.slice(pos, pos + segLen));
      pos += segLen;

      if (segLen < 255) {
        packets.push(concatBytes(current));
        current = [];
        if (packets.length >= 2) return packets;
      }
    }

    offset = pos;
  }

  return packets;
}

export function decodeFlacPictureBlock(block: Uint8Array): { mime: string; base64: string } | null {
  try {
    if (block.length < 32) return null;
    let offset = 4; // Skip picture type (4 bytes)
    const mimeLen = readU32BE(block, offset);
    offset += 4;
    if (offset + mimeLen > block.length) return null;

    let mime = Buffer.from(block.slice(offset, offset + mimeLen)).toString('ascii').trim();
    if (!mime || mime === '-->') mime = 'image/jpeg';
    offset += mimeLen;

    const descLen = readU32BE(block, offset);
    offset += 4 + descLen; // Skip description
    offset += 16; // Skip width(4), height(4), colorDepth(4), colors(4)
    if (offset + 4 > block.length) return null;

    const dataLen = readU32BE(block, offset);
    offset += 4;
    if (offset + dataLen > block.length) {
      const remaining = block.slice(offset);
      return { mime, base64: Buffer.from(remaining).toString('base64') };
    }

    const imageData = block.slice(offset, offset + dataLen);
    return { mime, base64: Buffer.from(imageData).toString('base64') };
  } catch {
    return null;
  }
}

export function parseVorbisComment(bytes: Uint8Array, headerOffset = 0): ParsedAudioMetadata {
  const result: ParsedAudioMetadata = {};
  try {
    let offset = headerOffset;
    if (offset + 4 > bytes.length) return result;
    const vendorLen = readU32LE(bytes, offset);
    offset += 4 + vendorLen;
    if (offset + 4 > bytes.length) return result;

    const commentCount = readU32LE(bytes, offset);
    offset += 4;

    for (let i = 0; i < commentCount && offset + 4 <= bytes.length; i++) {
      const len = readU32LE(bytes, offset);
      offset += 4;
      if (offset + len > bytes.length) break;

      const comment = Buffer.from(bytes.slice(offset, offset + len)).toString('utf8');
      offset += len;

      const eq = comment.indexOf('=');
      if (eq === -1) continue;

      const key = comment.slice(0, eq).toUpperCase();
      const val = comment.slice(eq + 1).trim();

      if (key === 'TITLE' && !result.title) result.title = val;
      else if (key === 'ARTIST' && !result.artist) result.artist = val;
      else if (key === 'ALBUM' && !result.album) result.album = val;
      else if (key === 'METADATA_BLOCK_PICTURE' && !result.picture) {
        try {
          const picBuf = Buffer.from(val, 'base64');
          const decoded = decodeFlacPictureBlock(picBuf);
          if (decoded) result.picture = decoded;
        } catch {}
      }
    }
  } catch {}
  return result;
}

export function parseOpusTags(tagsPacket: Uint8Array): ParsedAudioMetadata {
  if (Buffer.from(tagsPacket.slice(0, 8)).toString('ascii') !== 'OpusTags') {
    return {};
  }
  return parseVorbisComment(tagsPacket, 8);
}

// ── 2. ID3v2 PARSER (MP3, WAV, FLAC, AIFF) ──

function decodeID3String(buf: Uint8Array, encodingByte: number): string {
  try {
    if (buf.length === 0) return '';
    const nodeBuf = Buffer.from(buf);

    if (encodingByte === 1 || encodingByte === 2) {
      // Check for UTF-16 Big Endian BOM (FE FF)
      if (nodeBuf.length >= 2 && nodeBuf[0] === 0xfe && nodeBuf[1] === 0xff) {
        const swapped = Buffer.alloc(nodeBuf.length - 2);
        for (let i = 0; i < swapped.length; i += 2) {
          if (i + 1 < swapped.length) {
            swapped[i] = nodeBuf[i + 3];
            swapped[i + 1] = nodeBuf[i + 2];
          }
        }
        return swapped.toString('utf16le').replace(/\0+$/, '').trim();
      }
      
      // Little Endian BOM (FF FE) or assume LE
      let slice = nodeBuf;
      if (nodeBuf.length >= 2 && nodeBuf[0] === 0xff && nodeBuf[1] === 0xfe) {
        slice = nodeBuf.slice(2);
      }
      return slice.toString('utf16le').replace(/\0+$/, '').trim();
    }

    if (encodingByte === 0) return nodeBuf.toString('latin1').replace(/\0+$/, '').trim();
    return nodeBuf.toString('utf8').replace(/\0+$/, '').trim();
  } catch {
    return '';
  }
}

export function parseID3v2(bytes: Buffer): ParsedAudioMetadata | null {
  try {
    if (bytes.length < 10) return null;
    const id3Index = bytes.indexOf(Buffer.from('ID3'));
    if (id3Index === -1 || id3Index > 1024) return null;

    const versionMajor = bytes[id3Index + 3];
    const flags = bytes[id3Index + 5];
    const isExtended = (flags & 0x40) !== 0;
    const tagSize = readSyncSafeU32(bytes, id3Index + 6);
    let pos = id3Index + 10;
    const endPos = Math.min(bytes.length, pos + tagSize);

    if (isExtended && pos + 4 <= endPos) {
      const extSize = versionMajor === 4 ? readSyncSafeU32(bytes, pos) : readU32BE(bytes, pos);
      pos += extSize;
    }

    const result: ParsedAudioMetadata = {};

    while (pos < endPos) {
      if (versionMajor === 2) {
        // ID3v2.2 uses 3-char frame IDs and 3-byte lengths
        if (pos + 6 > endPos) break;
        const frameId = bytes.toString('ascii', pos, pos + 3);
        if (frameId.charCodeAt(0) === 0) break;
        const frameSize = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
        pos += 6;
        if (pos + frameSize > endPos || frameSize <= 0) break;

        const frameData = bytes.slice(pos, pos + frameSize);
        pos += frameSize;

        if (frameId === 'TT2' && !result.title) result.title = decodeID3String(frameData.slice(1), frameData[0]);
        else if (frameId === 'TP1' && !result.artist) result.artist = decodeID3String(frameData.slice(1), frameData[0]);
        else if (frameId === 'TAL' && !result.album) result.album = decodeID3String(frameData.slice(1), frameData[0]);
        else if (frameId === 'PIC' && !result.picture) {
          try {
            const format = frameData.toString('ascii', 1, 4).toLowerCase();
            const mime = format === 'png' ? 'image/png' : 'image/jpeg';
            let imgStart = 5;
            while (imgStart < frameData.length && frameData[imgStart] !== 0) imgStart++;
            imgStart++;
            if (imgStart < frameData.length) {
              result.picture = { mime, base64: frameData.slice(imgStart).toString('base64') };
            }
          } catch {}
        }
      } else {
        // ID3v2.3 and ID3v2.4 use 4-char frame IDs and 4-byte lengths
        if (pos + 10 > endPos) break;
        const frameId = bytes.toString('ascii', pos, pos + 4);
        if (frameId.charCodeAt(0) === 0 || !/^[A-Z0-9]{4}$/.test(frameId)) break;

        const frameSize = versionMajor === 4
          ? readSyncSafeU32(bytes, pos + 4)
          : readU32BE(bytes, pos + 4);

        pos += 10; // Skip frame header (4 id + 4 size + 2 flags)
        if (pos + frameSize > endPos || frameSize <= 0) break;

        const frameData = bytes.slice(pos, pos + frameSize);
        pos += frameSize;

        if (frameId === 'TIT2' && !result.title) {
          result.title = decodeID3String(frameData.slice(1), frameData[0]);
        } else if (frameId === 'TPE1' && !result.artist) {
          result.artist = decodeID3String(frameData.slice(1), frameData[0]);
        } else if (frameId === 'TALB' && !result.album) {
          result.album = decodeID3String(frameData.slice(1), frameData[0]);
        } else if (frameId === 'APIC' && !result.picture) {
          try {
            const encoding = frameData[0];
            let mimeEnd = 1;
            while (mimeEnd < frameData.length && frameData[mimeEnd] !== 0) mimeEnd++;
            let mime = frameData.toString('ascii', 1, mimeEnd).trim();
            if (!mime.includes('/')) mime = mime.toLowerCase().includes('png') ? 'image/png' : 'image/jpeg';

            let imgStart = mimeEnd + 2; // skip mime terminator and pic type
            if (encoding === 0 || encoding === 3) {
              while (imgStart < frameData.length && frameData[imgStart] !== 0) imgStart++;
              imgStart++;
            } else {
              while (imgStart + 1 < frameData.length && (frameData[imgStart] !== 0 || frameData[imgStart + 1] !== 0)) imgStart += 2;
              imgStart += 2;
            }

            if (imgStart < frameData.length) {
              result.picture = {
                mime,
                base64: frameData.slice(imgStart).toString('base64'),
              };
            }
          } catch {}
        }
      }
    }

    return (result.title || result.artist || result.picture) ? result : null;
  } catch {
    return null;
  }
}

// ── 3. MP4 / M4A / AAC ATOM PARSER ──

export function parseMp4Atoms(bytes: Buffer): ParsedAudioMetadata | null {
  try {
    const ilstIdx = bytes.indexOf(Buffer.from('ilst'));
    if (ilstIdx === -1) return null;

    const result: ParsedAudioMetadata = {};
    let pos = ilstIdx + 4;
    const ilstSize = readU32BE(bytes, ilstIdx - 4);
    const endPos = Math.min(bytes.length, ilstIdx + ilstSize);

    while (pos + 8 <= endPos) {
      const atomSize = readU32BE(bytes, pos);
      if (atomSize < 8 || pos + atomSize > endPos) break;
      const atomName = bytes.toString('binary', pos + 4, pos + 8);
      const dataIdx = bytes.indexOf(Buffer.from('data'), pos);

      if (dataIdx !== -1 && dataIdx < pos + atomSize) {
        const dataPayloadStart = dataIdx + 12; // 'data' (4) + flags/type (8)
        const dataPayloadEnd = pos + atomSize;
        if (dataPayloadStart < dataPayloadEnd) {
          const payload = bytes.slice(dataPayloadStart, dataPayloadEnd);

          if (atomName === '\xa9nam' && !result.title) result.title = payload.toString('utf8').trim();
          else if (atomName === '\xa9ART' && !result.artist) result.artist = payload.toString('utf8').trim();
          else if (atomName === '\xa9alb' && !result.album) result.album = payload.toString('utf8').trim();
          else if (atomName === 'covr' && !result.picture) {
            const isPng = payload[0] === 0x89 && payload[1] === 0x50;
            result.picture = {
              mime: isPng ? 'image/png' : 'image/jpeg',
              base64: payload.toString('base64'),
            };
          }
        }
      }
      pos += atomSize;
    }

    return (result.title || result.artist || result.picture) ? result : null;
  } catch {
    return null;
  }
}

// ── 4. RIFF / WAV INFO PARSER ──

export function parseRiffInfo(bytes: Buffer): ParsedAudioMetadata | null {
  try {
    if (bytes.length < 12 || bytes.toString('ascii', 0, 4) !== 'RIFF') return null;
    const infoIdx = bytes.indexOf(Buffer.from('INFO'));
    if (infoIdx === -1) return null;

    const result: ParsedAudioMetadata = {};
    let pos = infoIdx + 4;
    const maxSearch = Math.min(bytes.length, pos + 4096);

    while (pos + 8 <= maxSearch) {
      const chunkId = bytes.toString('ascii', pos, pos + 4);
      const chunkSize = readU32LE(bytes, pos + 4);
      pos += 8;
      if (chunkSize <= 0 || pos + chunkSize > maxSearch) break;

      const chunkData = bytes.slice(pos, pos + chunkSize).toString('utf8').replace(/\0+$/, '').trim();
      if (chunkId === 'INAM' && !result.title) result.title = chunkData;
      else if (chunkId === 'IART' && !result.artist) result.artist = chunkData;
      else if (chunkId === 'IPRD' && !result.album) result.album = chunkData;

      pos += chunkSize + (chunkSize % 2); // Word aligned
    }

    return (result.title || result.artist) ? result : null;
  } catch {
    return null;
  }
}

// ── 5. UNIVERSAL ARTWORK HEX SCANNER (FALLBACK) ──

export function extractUniversalArtwork(
  bytes: Buffer,
  strict: boolean = false
): { ext: string; base64: string } | null {
  const jpgMagic = Buffer.from([0xff, 0xd8, 0xff]);
  const jpgEndMagic = Buffer.from([0xff, 0xd9]);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const pngEndMagic = Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);

  let jpgStart = bytes.indexOf(jpgMagic);
  let pngStart = bytes.indexOf(pngMagic);

  if (jpgStart !== -1 && pngStart !== -1) {
    if (jpgStart < pngStart) pngStart = -1;
    else jpgStart = -1;
  }

  if (jpgStart !== -1) {
    const endIdx = bytes.indexOf(jpgEndMagic, jpgStart + 3);
    if (endIdx === -1) {
      if (strict) return null;
      // Allow partial stream extract if big enough (> 8KB)
      if (bytes.length - jpgStart > 8192) {
        return { ext: 'jpg', base64: bytes.slice(jpgStart, bytes.length).toString('base64') };
      }
      return null;
    }
    return { ext: 'jpg', base64: bytes.slice(jpgStart, endIdx + 2).toString('base64') };
  }

  if (pngStart !== -1) {
    const endIdx = bytes.indexOf(pngEndMagic, pngStart + 8);
    if (endIdx === -1) {
      if (strict) return null;
      if (bytes.length - pngStart > 8192) {
        return { ext: 'png', base64: bytes.slice(pngStart, bytes.length).toString('base64') };
      }
      return null;
    }
    return { ext: 'png', base64: bytes.slice(pngStart, endIdx + 8).toString('base64') };
  }

  return null;
}

// ── 6. SMART FILENAME CLEANER & METADATA FALLBACK ──

export function cleanTrackFilename(fileName: string): { title: string; artist: string } {
  // 1. Remove file extension (.mp3, .opus, .wav, .flac, etc.)
  let raw = (fileName || 'Unknown').replace(/\.[^/.]+$/, '').trim();

  // 2. Remove common web promo tags, bitrates, and brackets
  raw = raw
    .replace(/\[(?:320kbps|128kbps|FLAC|MP3|www\.[^\]]+|Songspk|Pagalworld|DJMaza)\]/gi, '')
    .replace(/\((?:Official\s*(?:Music\s*)?Video|Audio|Lyric\s*Video|HD|HQ|4K)\)/gi, '')
    .replace(/_(?:320kbps|128kbps|songspk)/gi, '')
    .trim();

  // 3. Strip leading track numbers safely (e.g., "01 - ", "001. ", "01_ ", "01 ", but protect "007 Theme")
  const trackNumMatch = raw.match(/^(\d{1,3})[\s._-]+([a-zA-Z\u00C0-\u024F\u0900-\u0D7F].*)$/);
  if (trackNumMatch && trackNumMatch[2]) {
    raw = trackNumMatch[2].trim();
  }

  let title = raw;
  let artist = 'Unknown Artist';

  // 4. Intelligent Hyphen Parsing:
  // Count spaced hyphens ' - ' vs raw hyphens '-'
  const spacedParts = raw.split(/\s+-\s+/);
  
  if (spacedParts.length === 2) {
    // Standard "Artist - Title" format
    const p1 = spacedParts[0].trim();
    const p2 = spacedParts[1].trim();
    if (p1.length > 0 && p2.length > 0) {
      artist = p1;
      title = p2;
    }
  } else if (spacedParts.length > 2) {
    // Multi-hyphen song title like "Hal - E - Dil" or "Artist - Song - Remix"
    // Keep entire phrase as title so we never butcher "Hal - E - Dil" into "Hal" + "E - Dil"
    title = raw;
    artist = 'Unknown Artist';
  } else if (raw.includes('-') && !raw.includes(' - ')) {
    // Strict hyphen without spaces (e.g. "Artist-Song")
    const strictParts = raw.split('-');
    if (strictParts.length === 2 && strictParts[0].trim().length > 3 && strictParts[1].trim().length > 3) {
      artist = strictParts[0].trim();
      title = strictParts[1].trim();
    } else {
      title = raw;
    }
  }

  // 5. Check for "Title (feat. Artist)" or "Title ft. Artist"
  const featMatch = title.match(/^(.*?)\s+[\(\[]?(?:feat|ft)\.?\s+([^\)\]]+)[\)\]]?$/i);
  if (featMatch) {
    title = featMatch[1].trim();
    if (artist === 'Unknown Artist') {
      artist = featMatch[2].trim();
    }
  }

  return {
    title: title || 'Unknown Title',
    artist: artist || 'Unknown Artist',
  };
}