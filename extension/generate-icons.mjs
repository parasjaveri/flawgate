/** Render the website mark for Chromium's three required PNG sizes. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = join(__dirname, 'icons');

const MARK = readFileSync(join(__dirname, '../docs/assets/mark.svg'), 'utf8');
const [TILE, NAVY, BLUE] = Array.from(MARK.matchAll(/fill="#([\da-f]{6})"/gi),
  ([, rgb]) => [...Buffer.from(rgb, 'hex'), 255]);
const CLEAR = [0, 0, 0, 0];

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
  // Coordinates follow docs/assets/mark.svg in its 48-unit viewBox.
  const x = u * 48, y = v * 48;
  if (sdRoundedRect(x, y, 24, 24, 24, 24, 12) > 0) return CLEAR;
  const gate = x >= 33 && x <= 42 && y >= 22 - (x - 33) * 6 / 9 && y <= 43 - (x - 33) * 5 / 9;
  if (gate) return BLUE;
  const corner = x <= 19 && y <= 18 && Math.abs(Math.hypot(x - 19, y - 18) - 9.5) <= 4.5;
  const stem = x >= 5 && x <= 14 && y >= 18 && y <= 43 - (x - 5) * 5 / 9;
  const top = x >= 19 && y >= 4 && y <= 13 && x <= 44 - (y - 4) * 7 / 9;
  const arm = x >= 14 && y >= 21 && y <= 30 && x <= 30 - (y - 21) * 7 / 9;
  return corner || stem || top || arm ? NAVY : TILE;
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

export function generateAllIcons() {
  mkdirSync(ICONS_DIR, { recursive: true });
  for (const dir of ['extension/icons', 'plugin/assets', 'skills/flawgate/assets',
    'skills/flawgate-marketing/assets', 'skills/flawgate-foresight/assets',
    'plugin/skills/flawgate/assets', 'plugin/skills/flawgate-marketing/assets', 'plugin/skills/flawgate-foresight/assets']) {
    const target = join(__dirname, '..', dir);
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, dir === 'extension/icons' ? 'icon.svg' : 'logo.svg'), MARK, 'utf8');
  }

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
