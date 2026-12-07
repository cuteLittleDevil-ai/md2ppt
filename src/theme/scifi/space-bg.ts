import { deflateSync } from "node:zlib";

let cachedDataUri: string | null = null;

function buildCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = buildCrcTable();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    const byte = buf[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4x4 Bayer matrix for smooth, high-compression dithering without noisy grain
const BAYER_4X4 = [
  [-0.45, 0.05, -0.32, 0.18],
  [0.3, -0.2, 0.43, -0.07],
  [-0.26, 0.24, -0.39, 0.11],
  [0.48, -0.02, 0.36, -0.14],
];

/**
 * Generates a calm, ultra-dark 16:9 deep-space starfield PNG with a large, faint
 * dark-teal planetary horizon arc cropped at the right edge and soft diagonal nebula dust.
 */
export function generateDeepSpaceBackgroundPng(width = 960, height = 540): Buffer {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  const rand = mulberry32(20261207);

  // Large planetary arc softly cropped off the right/bottom edge (matches dark Keynote space vibe)
  const planetCx = 0.84;
  const planetCy = 0.6;
  const planetR = 0.45;
  const aspect = width / height;

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 1; // PNG Sub filter for much smaller file size
    const ny = y / height;
    const bayerRow = BAYER_4X4[y & 3] ?? [0, 0, 0, 0];

    let prevR = 0;
    let prevG = 0;
    let prevB = 0;

    for (let x = 0; x < width; x += 1) {
      const nx = x / width;

      // Calm midnight navy-indigo gradient
      let r = 8 + 4 * (1 - Math.abs(nx - 0.35)) + 2 * (1 - ny);
      let g = 10 + 5 * (1 - Math.abs(ny - 0.5)) + 2 * nx;
      let b = 22 + 12 * (1 - Math.abs(nx - 0.4)) * (1 - Math.abs(ny - 0.55));

      // Subtle diagonal cosmic dust band (bottom-left -> top-right)
      const diagDist = Math.abs(ny - 0.94 + 0.78 * (nx - 0.08));
      const dustBand = Math.exp(-(diagDist * diagDist) / 0.018);
      r += 8 * dustBand;
      g += 10 * dustBand;
      b += 20 * dustBand;

      // Subtle cropped planetary silhouette + whisper-soft atmospheric rim
      const dx = (nx - planetCx) * aspect;
      const dy = ny - planetCy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const rimDelta = dist - planetR;

      if (dist < planetR) {
        const innerFade = Math.exp(-((planetR - dist) * (planetR - dist)) / 0.008);
        const centerGlow = Math.exp(
          -((dx + 0.08) * (dx + 0.08) + (dy + 0.04) * (dy + 0.04)) / 0.09,
        );
        r = r * 0.65 + 3 + 4 * innerFade + 3 * centerGlow;
        g = g * 0.7 + 9 + 10 * innerFade + 11 * centerGlow;
        b = b * 0.74 + 12 + 13 * innerFade + 11 * centerGlow;
      } else {
        const outerHalo = Math.exp(-(rimDelta * rimDelta) / 0.0035);
        r += 2 * outerHalo;
        g += 10 * outerHalo;
        b += 14 * outerHalo;
      }

      // Very delicate top-arc rim light (never competes with foreground text)
      const rimLine = Math.exp(-(rimDelta * rimDelta) / 0.00009);
      const topArcBias = Math.max(
        0,
        0.85 - 0.9 * (ny - (planetCy - planetR)) - 0.25 * Math.abs(nx - planetCx),
      );
      const rimGlow = rimLine * topArcBias;
      r += 5 * rimGlow;
      g += 20 * rimGlow;
      b += 26 * rimGlow;

      const dither = bayerRow[x & 3] ?? 0;
      const cr = Math.max(0, Math.min(255, Math.round(r + dither)));
      const cg = Math.max(0, Math.min(255, Math.round(g + dither)));
      const cb = Math.max(0, Math.min(255, Math.round(b + dither)));

      const idx = rowStart + 1 + x * 3;
      raw[idx] = (cr - prevR) & 0xff;
      raw[idx + 1] = (cg - prevG) & 0xff;
      raw[idx + 2] = (cb - prevB) & 0xff;

      prevR = cr;
      prevG = cg;
      prevB = cb;
    }
  }

  // Decode-free star overlay: instead use filter 0 on a separate pixel buffer first?
  // Simpler & exact: keep an RGB buffer, paint stars outside planet silhouette, then Sub-filter!
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = rowStart + 1 + x * 3;
      r = (r + (raw[idx] ?? 0)) & 0xff;
      g = (g + (raw[idx + 1] ?? 0)) & 0xff;
      b = (b + (raw[idx + 2] ?? 0)) & 0xff;
      const p = (y * width + x) * 3;
      rgb[p] = r;
      rgb[p + 1] = g;
      rgb[p + 2] = b;
    }
  }

  // Crisp subtle stars (occluded by the planet silhouette for realistic depth)
  const starCount = 210;
  for (let i = 0; i < starCount; i += 1) {
    const sx = Math.floor(rand() * (width - 4)) + 2;
    const sy = Math.floor(rand() * (height - 4)) + 2;
    const dx = (sx / width - planetCx) * aspect;
    const dy = sy / height - planetCy;
    if (Math.sqrt(dx * dx + dy * dy) < planetR * 0.97) {
      continue;
    }

    const brightness = 0.22 + rand() * 0.58;
    const isMintTint = rand() < 0.24;
    const radius = rand() < 0.1 ? 1 : 0;

    for (let oy = -radius; oy <= radius; oy += 1) {
      for (let ox = -radius; ox <= radius; ox += 1) {
        const falloff = ox === 0 && oy === 0 ? 1 : 0.3;
        const p = ((sy + oy) * width + (sx + ox)) * 3;
        const boost = Math.round(120 * brightness * falloff);
        rgb[p] = Math.min(255, (rgb[p] ?? 0) + (isMintTint ? Math.round(boost * 0.4) : boost));
        rgb[p + 1] = Math.min(
          255,
          (rgb[p + 1] ?? 0) + (isMintTint ? Math.round(boost * 1.05) : boost),
        );
        rgb[p + 2] = Math.min(255, (rgb[p + 2] ?? 0) + Math.round(boost * 1.05));
      }
    }
  }

  // Re-encode with PNG Sub filter for compact size
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 1;
    let prevR = 0;
    let prevG = 0;
    let prevB = 0;
    for (let x = 0; x < width; x += 1) {
      const p = (y * width + x) * 3;
      const cr = rgb[p] ?? 0;
      const cg = rgb[p + 1] ?? 0;
      const cb = rgb[p + 2] ?? 0;
      const idx = rowStart + 1 + x * 3;
      raw[idx] = (cr - prevR) & 0xff;
      raw[idx + 1] = (cg - prevG) & 0xff;
      raw[idx + 2] = (cb - prevB) & 0xff;
      prevR = cr;
      prevG = cg;
      prevB = cb;
    }
  }

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function getDeepSpaceBackgroundDataUri(): string {
  if (!cachedDataUri) {
    const png = generateDeepSpaceBackgroundPng();
    cachedDataUri = `image/png;base64,${png.toString("base64")}`;
  }
  return cachedDataUri;
}
