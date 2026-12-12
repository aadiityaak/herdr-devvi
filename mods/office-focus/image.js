// The focus scene's background: how big a picture is, and how to fill a box with it
// without stretching it (the middle of the picture stays in the middle).
import * as fs from "fs/promises";

export const DEFAULT_ASPECT = 1600 / 500;

// Width / height of a PNG, JPEG, GIF or WebP, read from its header. Null when the
// format is something else or the file is too short to tell.
export async function aspectOf(path) {
  const b = await fs.readFile(path).catch(() => null);
  if (!b || b.length < 24) return null;
  // PNG: IHDR, two big-endian 32-bit sides after the 8-byte signature.
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    return w && h ? w / h : null;
  }
  // GIF: the logical screen is two little-endian 16-bit sides.
  if (b.toString("ascii", 0, 3) === "GIF") {
    const w = b.readUInt16LE(6), h = b.readUInt16LE(8);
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
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7);
        return w && h ? w / h : null;
      }
      i += 2 + len;
    }
    return null;
  }
  // WebP: the extended header carries 24-bit sides; the lossy one has a 14-bit frame.
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    if (b.length < 30) return null;
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") {
      const w = 1 + b.readUIntLE(24, 3), h = 1 + b.readUIntLE(27, 3);
      return w && h ? w / h : null;
    }
    if (kind === "VP8 ") {
      const w = b.readUInt16LE(26) & 0x3fff, h = b.readUInt16LE(28) & 0x3fff;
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
