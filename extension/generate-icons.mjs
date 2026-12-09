/**
 * Zero-dependency PNG + SVG icon generator for FlawGate Chrome Extension.
 * Produces pixel-exact 16x16, 48x48, and 128x128 RGBA PNG files matching
 * FlawGate's Obsidian (#0F172A) + Pure White (#FFFFFF) + Nike Chicago Red (#CE1141) mark.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = join(__dirname, 'icons');

// Palette — Braun / Leica Obsidian + Pure White + Surgical Chicago Red dot
const OBSIDIAN = [0x0f, 0x17, 0x2a, 0xff];       // #0F172A Obsidian Black
const OBSIDIAN_RIM = [0x09, 0x0e, 0x1a, 0xff];   // #090E1A Subtle border depth
const WHITE = [0xff, 0xff, 0xff, 0xff];          // #FFFFFF Pure White
const CHICAGO_RED = [0xce, 0x11, 0x41, 0xff];    // #CE1141 Nike Chicago Red dot

// Precompute CRC32 table for PNG chunk integrity
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Signed distance to a rounded rectangle centered at (cx, cy) with half-size (hx, hy) and radius r.
 */
function sdRoundedRect(x, y, cx, cy, hx, hy, r) {
  const dx = Math.abs(x - cx) - (hx - r);
  const dy = Math.abs(y - cy) - (hy - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

/**
 * Sample the FlawGate architectural icon at normalized coordinates u, v in [0, 1].
 * Uses 4x4 supersampling per pixel for crisp anti-aliased edges at every size.
 */
function sampleIcon(u, v) {
  // Outer rounded square tile
  const outerDist = sdRoundedRect(u, v, 0.5, 0.5, 0.46, 0.46, 0.17);
  if (outerDist > 0) {
    return [0, 0, 0, 0];
  }

  // Subtle dark obsidian rim
  if (outerDist > -0.045) {
    return OBSIDIAN_RIM;
  }

  // Geometric architectural "F" gate monogram in Pure White
  const inStem = u >= 0.27 && u <= 0.41 && v >= 0.22 && v <= 0.78;
  const inTopBar = u >= 0.27 && u <= 0.74 && v >= 0.22 && v <= 0.355;
  const inMidBar = u >= 0.27 && u <= 0.63 && v >= 0.45 && v <= 0.575;
  if (inStem || inTopBar || inMidBar) {
    return WHITE;
  }

  // Signature FlawGate Chicago Red diagnostic dot (bottom-right quadrant)
  const dotDist = Math.hypot(u - 0.695, v - 0.695);
  if (dotDist <= 0.115) {
    return CHICAGO_RED;
  }

  return OBSIDIAN;
}

function renderIconRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 4; // 4x4 supersampling

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const [sr, sg, sb, sa] = sampleIcon(u, v);
          const alpha = sa / 255;
          r += sr * alpha;
          g += sg * alpha;
          b += sb * alpha;
          a += sa;
        }
      }

      const samples = ss * ss;
      const outA = Math.round(a / samples);
      const idx = (y * size + x) * 4;
      if (outA > 0) {
        const norm = a / 255;
        rgba[idx] = Math.min(255, Math.round(r / norm));
        rgba[idx + 1] = Math.min(255, Math.round(g / norm));
        rgba[idx + 2] = Math.min(255, Math.round(b / norm));
        rgba[idx + 3] = outA;
      } else {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      }
    }
  }
  return rgba;
}

function generateSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="5" y="5" width="118" height="118" rx="22" fill="#0F172A" stroke="#090E1A" stroke-width="5"/>
  <path d="M35 28 H95 V45 H52 V58 H81 V74 H52 V100 H35 Z" fill="#FFFFFF"/>
  <circle cx="89" cy="89" r="14.5" fill="#CE1141"/>
</svg>
`;
}

export function generateAllIcons() {
  mkdirSync(ICONS_DIR, { recursive: true });
  writeFileSync(join(ICONS_DIR, 'icon.svg'), generateSvg(), 'utf8');

  const generated = [];
  for (const size of [16, 48, 128]) {
    const rgba = renderIconRgba(size);
    const png = encodePng(size, size, rgba);
    const outPath = join(ICONS_DIR, `icon-${size}.png`);
    writeFileSync(outPath, png);
    generated.push({ size, path: outPath, bytes: png.length });
  }
  return generated;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const results = generateAllIcons();
  for (const r of results) {
    console.log(`Generated ${r.path} (${r.size}x${r.size}, ${r.bytes} bytes)`);
  }
}
