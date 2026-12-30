// Pure-Node anti-aliased icon & splash generator for English Practice.
// Generates assets/icon.png, assets/adaptive-icon.png, assets/splash-icon.png,
// and Android launcher mipmap + splashscreen_logo resources with zero native deps.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------- minimal PNG encoder (RGBA 8-bit) ----------
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * (stride + 1);
    raw[rowOff] = 0; // filter None
    rgba.copy(raw, rowOff + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- SDF primitives & color blending ----------
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
function smin(a, b, k) {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return b * (1 - h) + a * h - k * h * (1 - h);
}
function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}
function sdSegment(px, py, ax, ay, bx, by, r) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay || 1));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}
function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdPolygon(px, py, v) {
  let d = (px - v[0][0]) ** 2 + (py - v[0][1]) ** 2;
  let s = 1.0;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const ex = v[j][0] - v[i][0];
    const ey = v[j][1] - v[i][1];
    const wx = px - v[i][0];
    const wy = py - v[i][1];
    const t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey || 1));
    const bx = wx - ex * t;
    const by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c1 = py >= v[i][1];
    const c2 = py < v[j][1];
    const c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}

const COL = {
  navy: [15, 41, 66],         // #0F2942
  navyLight: [23, 59, 94],    // #173B5E
  navyShadow: [8, 22, 36],    // #081624
  royal: [29, 78, 216],       // #1D4ED8
  royalBright: [59, 130, 246],// #3B82F6
  emerald: [16, 185, 129],    // #10B981
  emeraldDeep: [5, 150, 105], // #059669
  cream: [248, 250, 252],     // #F8FAFC
  skySoft: [186, 230, 253],   // #BAE6FD
};

// Emblem polygon geometry (normalized emblem space)
const CX = -0.05;
const CY = -0.10;
const TAIL_POLY = [
  [-0.38, 0.22],
  [-0.08, 0.22],
  [-0.45, 0.47],
];
const LEFT_PAGE_POLY = [
  [CX - 0.31, CY - 0.16],
  [CX - 0.045, CY - 0.10],
  [CX - 0.045, CY + 0.16],
  [CX - 0.31, CY + 0.10],
];
const RIGHT_PAGE_POLY = [
  [CX + 0.045, CY - 0.10],
  [CX + 0.31, CY - 0.16],
  [CX + 0.31, CY + 0.10],
  [CX + 0.045, CY + 0.16],
];

function blendOver(dst, rgb, alpha) {
  const a = clamp01(alpha);
  if (a <= 0) return;
  const outA = a + dst[3] * (1 - a);
  if (outA <= 0) return;
  dst[0] = (rgb[0] * a + dst[0] * dst[3] * (1 - a)) / outA;
  dst[1] = (rgb[1] * a + dst[1] * dst[3] * (1 - a)) / outA;
  dst[2] = (rgb[2] * a + dst[2] * dst[3] * (1 - a)) / outA;
  dst[3] = outA;
}

/**
 * Sample normalized coordinate (u, v) in [-1, 1] x [-1, 1].
 * mode:
 *   "square"   - full bleed background (Expo / store icon.png)
 *   "rounded"  - rounded-square icon (Android ic_launcher)
 *   "circle"   - circular icon (Android ic_launcher_round)
 *   "adaptive" - transparent background, scaled into safe zone (adaptive-icon.png)
 *   "splash"   - transparent background, clean emblem for dark navy splash screen
 */
function samplePixel(u, v, pxSize, mode) {
  const aa = pxSize * 1.35;
  const out = [0, 0, 0, 0];

  const hasBg = mode === "square" || mode === "rounded" || mode === "circle";
  let maskA = 1;
  if (mode === "rounded") {
    const d = sdRoundedBox(u, v, 0, 0, 0.96, 0.96, 0.24);
    maskA = 1 - smoothstep(-aa, aa, d);
    if (maskA <= 0) return [0, 0, 0, 0];
  } else if (mode === "circle") {
    const d = sdCircle(u, v, 0, 0, 0.96);
    maskA = 1 - smoothstep(-aa, aa, d);
    if (maskA <= 0) return [0, 0, 0, 0];
  }

  if (hasBg) {
    // Deep navy gradient (#0F2942 -> #173B5E)
    const rad = clamp01(1 - Math.hypot(u * 0.85, (v + 0.16) * 0.85));
    const bgR = COL.navy[0] + (COL.navyLight[0] - COL.navy[0]) * rad;
    const bgG = COL.navy[1] + (COL.navyLight[1] - COL.navy[1]) * rad;
    const bgB = COL.navy[2] + (COL.navyLight[2] - COL.navy[2]) * rad;
    blendOver(out, [bgR, bgG, bgB], 1);

    // Subtle royal blue (#1D4ED8) glow top-right
    const glowBlue = clamp01(1 - Math.hypot(u - 0.58, v + 0.58) / 0.92);
    blendOver(out, COL.royal, glowBlue * glowBlue * 0.30);

    // Subtle emerald (#10B981) glow bottom-right/bottom-left accent
    const glowEmerald = clamp01(1 - Math.hypot(u - 0.48, v - 0.58) / 0.80);
    blendOver(out, COL.emerald, glowEmerald * glowEmerald * 0.18);

    // Subtle study focus halo ring
    const ringD = Math.abs(sdCircle(u, v, 0, 0, 0.74)) - 0.010;
    blendOver(out, COL.skySoft, (1 - smoothstep(-aa, aa, ringD)) * 0.15);
  }

  // Scale emblem cleanly into safe zones
  const scale = mode === "adaptive" ? 1.48 : mode === "splash" ? 1.18 : 1.06;
  const x = u * scale;
  const y = v * scale;
  const eaa = aa * scale;

  // Badge geometry (bottom-right emerald checkmark badge)
  const bx = 0.40;
  const by = 0.28;
  const br = 0.23;
  const badgeD = sdCircle(x, y, bx, by, br);
  const badgeKnockoutD = sdCircle(x, y, bx, by, br + 0.055);

  // 1) Stylized Speech Bubble (cream #F8FAFC) with smooth tail & badge cutout
  const bubbleBodyD = sdRoundedBox(x, y, -0.05, -0.09, 0.54, 0.39, 0.17);
  const bubbleTailD = sdPolygon(x, y, TAIL_POLY) - 0.032;
  const bubbleRawD = smin(bubbleBodyD, bubbleTailD, 0.045);
  const bubbleCutD = Math.max(bubbleRawD, -badgeKnockoutD);

  // Soft depth shadow under bubble when background is present
  if (hasBg) {
    const shadowBodyD = sdRoundedBox(x, y - 0.045, -0.05, -0.09, 0.54, 0.39, 0.17);
    const shadowTailD = sdPolygon(x, y - 0.045, TAIL_POLY) - 0.032;
    const shadowD = smin(shadowBodyD, shadowTailD, 0.045);
    const shadowA = (1 - smoothstep(-0.02, 0.09, shadowD)) * 0.32;
    blendOver(out, COL.navyShadow, shadowA);
  }

  // Fill cream speech bubble
  const bubbleA = 1 - smoothstep(-eaa, eaa, bubbleCutD);
  if (bubbleA > 0) {
    // Subtle top-to-bottom tint inside cream bubble for refined depth
    const tint = clamp01((y + 0.48) / 0.96);
    const cR = COL.cream[0] - tint * 8;
    const cG = COL.cream[1] - tint * 7;
    const cB = COL.cream[2] - tint * 4;
    blendOver(out, [cR, cG, cB], bubbleA);
  }

  // 2) Open Book spread inside the speech bubble (royal blue #1D4ED8)
  const leftPageD = sdPolygon(x, y, LEFT_PAGE_POLY) - 0.026;
  const rightPageD = sdPolygon(x, y, RIGHT_PAGE_POLY) - 0.026;
  const pagesD = Math.max(Math.min(leftPageD, rightPageD), bubbleCutD);
  const pagesA = 1 - smoothstep(-eaa, eaa, pagesD);
  if (pagesA > 0) {
    const pageGrad = clamp01((y - (CY - 0.18)) / 0.36);
    const pR = COL.royalBright[0] + (COL.royal[0] - COL.royalBright[0]) * pageGrad;
    const pG = COL.royalBright[1] + (COL.royal[1] - COL.royalBright[1]) * pageGrad;
    const pB = COL.royalBright[2] + (COL.royal[2] - COL.royalBright[2]) * pageGrad;
    blendOver(out, [pR, pG, pB], pagesA);
  }

  // Subtle book cover base V-stroke under open pages
  const baseL = sdSegment(x, y, CX - 0.28, CY + 0.165, CX, CY + 0.22, 0.015);
  const baseR = sdSegment(x, y, CX, CY + 0.22, CX + 0.28, CY + 0.165, 0.015);
  const baseD = Math.max(Math.min(baseL, baseR), bubbleCutD);
  blendOver(out, COL.royal, (1 - smoothstep(-eaa, eaa, baseD)) * 0.72);

  // Crisp cream text lines on both book pages
  const lineL1 = sdSegment(x, y, CX - 0.25, CY - 0.055, CX - 0.105, CY - 0.023, 0.016);
  const lineL2 = sdSegment(x, y, CX - 0.25, CY + 0.030, CX - 0.105, CY + 0.062, 0.016);
  const lineR1 = sdSegment(x, y, CX + 0.105, CY - 0.023, CX + 0.25, CY - 0.055, 0.016);
  const lineR2 = sdSegment(x, y, CX + 0.105, CY + 0.062, CX + 0.25, CY + 0.030, 0.016);
  const linesD = Math.min(lineL1, lineL2, lineR1, lineR2);
  blendOver(out, COL.cream, (1 - smoothstep(-eaa, eaa, linesD)) * 0.94);

  // 3) Emerald Checkmark Mastery Badge (#10B981)
  if (hasBg) {
    const bShadowD = sdCircle(x, y - 0.035, bx, by, br);
    blendOver(out, COL.navyShadow, (1 - smoothstep(-0.02, 0.07, bShadowD)) * 0.30);
  }
  const badgeA = 1 - smoothstep(-eaa, eaa, badgeD);
  if (badgeA > 0) {
    const g = clamp01(((x - bx) + (y - by) + br) / (2 * br));
    const eR = COL.emerald[0] + (COL.emeraldDeep[0] - COL.emerald[0]) * g;
    const eG = COL.emerald[1] + (COL.emeraldDeep[1] - COL.emerald[1]) * g;
    const eB = COL.emerald[2] + (COL.emeraldDeep[2] - COL.emerald[2]) * g;
    blendOver(out, [eR, eG, eB], badgeA);
  }

  // Crisp cream checkmark inside the emerald badge
  const chk1 = sdSegment(x, y, bx - 0.10, by + 0.005, bx - 0.025, by + 0.08, 0.036);
  const chk2 = sdSegment(x, y, bx - 0.025, by + 0.08, bx + 0.115, by - 0.075, 0.036);
  const chkD = Math.min(chk1, chk2);
  blendOver(out, COL.cream, 1 - smoothstep(-eaa, eaa, chkD));

  out[3] *= maskA;
  return out;
}

function renderIcon(size, mode, outPath) {
  const rgba = Buffer.alloc(size * size * 4);
  const pxSize = 2 / size;
  const sub = size <= 192 ? 2 : 1; // 2x2 SSAA on small launcher icons for razor-sharp edges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const u = ((x + (sx + 0.5) / sub) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) / sub) / size) * 2 - 1;
          const p = samplePixel(u, v, pxSize, mode);
          r += p[0] * p[3];
          g += p[1] * p[3];
          b += p[2] * p[3];
          a += p[3];
        }
      }
      const n = sub * sub;
      const outA = a / n;
      const idx = (y * size + x) * 4;
      if (outA > 0.0001) {
        rgba[idx] = Math.round(clamp01(r / a / 255) * 255);
        rgba[idx + 1] = Math.round(clamp01(g / a / 255) * 255);
        rgba[idx + 2] = Math.round(clamp01(b / a / 255) * 255);
        rgba[idx + 3] = Math.round(clamp01(outA) * 255);
      }
    }
  }
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, encodePng(size, size, rgba));
  console.log(`wrote ${outPath} (${size}x${size})`);
}

// 1) Expo assets
renderIcon(1024, "square", "assets/icon.png");
renderIcon(1024, "adaptive", "assets/adaptive-icon.png");
renderIcon(512, "splash", "assets/splash-icon.png");

// 2) Android launcher mipmaps (remove any template .webp files to avoid duplicate resources)
const mipmaps = [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192],
];
for (const [dir, sz] of mipmaps) {
  const base = join("android", "app", "src", "main", "res", dir);
  rmSync(join(base, "ic_launcher.webp"), { force: true });
  rmSync(join(base, "ic_launcher_round.webp"), { force: true });
  renderIcon(sz, "rounded", join(base, "ic_launcher.png"));
  renderIcon(sz, "circle", join(base, "ic_launcher_round.png"));
}

// 3) Android splash logos
const splashes = [
  ["drawable-mdpi", 192],
  ["drawable-hdpi", 288],
  ["drawable-xhdpi", 384],
  ["drawable-xxhdpi", 576],
  ["drawable-xxxhdpi", 768],
];
for (const [dir, sz] of splashes) {
  const base = join("android", "app", "src", "main", "res", dir);
  renderIcon(sz, "splash", join(base, "splashscreen_logo.png"));
}

console.log("English Practice icons & splash resources generated successfully.");
