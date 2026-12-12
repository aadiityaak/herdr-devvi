// The focus scene's background: how big a picture is, and how to fill a box with it
// without stretching it (the middle of the picture stays in the middle).
import * as fs from "fs/promises";

export const DEFAULT_ASPECT = 1920 / 160;

// Herdr's fs hands back a plain Uint8Array, not a Node Buffer, so there is no
// readUInt32BE: read the integers through a DataView and compare magic bytes by hand.
const view = (b) => new DataView(b.buffer, b.byteOffset ?? 0, b.byteLength ?? b.length);
const ascii = (b, at, text) => {
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false;
  return true;
};

// Width / height of a PNG, JPEG, GIF or WebP, read from its header. Null when the
// format is something else or the file is too short to tell.
export async function aspectOf(path) {
  const b = await fs.readFile(path).catch(() => null);
  if (!b || b.length < 24) return null;
  const dv = view(b);
  // PNG: IHDR, two big-endian 32-bit sides after the 8-byte signature.
  if (b[0] === 0x89 && ascii(b, 1, "PNG")) {
    const w = dv.getUint32(16), h = dv.getUint32(20);
    return w && h ? w / h : null;
  }
  // GIF: the logical screen is two little-endian 16-bit sides.
  if (ascii(b, 0, "GIF")) {
    const w = dv.getUint16(6, true), h = dv.getUint16(8, true);
    return w && h ? w / h : null;
  }
  // JPEG: walk the markers to the first start-of-frame, then read its height/width.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xff) { i++; continue; }
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = dv.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const h = dv.getUint16(i + 5), w = dv.getUint16(i + 7);
        return w && h ? w / h : null;
      }
      i += 2 + len;
    }
    return null;
  }
  // WebP: the extended header carries 24-bit sides; the lossy one has a 14-bit frame.
  if (ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) {
    if (b.length < 30) return null;
    if (ascii(b, 12, "VP8X")) {
      const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
      const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      return w && h ? w / h : null;
    }
    if (ascii(b, 12, "VP8 ")) {
      const w = dv.getUint16(26, true) & 0x3fff, h = dv.getUint16(28, true) & 0x3fff;
      return w && h ? w / h : null;
    }
  }
  return null;
}

// The rectangle `image()` needs to cover a `w` x `h` box from a picture of `aspect`,
// keeping its proportions and cropping the sides that do not fit (centred).
export function cover(w, h, aspect) {
  const ar = Number(aspect) > 0 ? Number(aspect) : DEFAULT_ASPECT;
  let width = w, height = w / ar;
  if (height < h) { height = h; width = h * ar; }
  return { left: (w - width) / 2, top: (h - height) / 2, width, height };
}
