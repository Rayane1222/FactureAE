// Generates build/icon.png (256x256, RGBA) with zero dependencies.
// A rounded indigo tile with a white "invoice" document mark.
// Run: node scripts/make-icon.js   (electron-builder turns this into the .ico)

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const S = 256;
const buf = Buffer.alloc(S * S * 4); // RGBA, transparent

function set(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 4;
  // simple source-over onto existing
  const da = buf[i + 3] / 255, sa = a / 255;
  const oa = sa + da * (1 - sa);
  if (oa === 0) return;
  buf[i]     = Math.round((r * sa + buf[i]     * da * (1 - sa)) / oa);
  buf[i + 1] = Math.round((g * sa + buf[i + 1] * da * (1 - sa)) / oa);
  buf[i + 2] = Math.round((b * sa + buf[i + 2] * da * (1 - sa)) / oa);
  buf[i + 3] = Math.round(oa * 255);
}

// rounded-rect coverage (0..1) for anti-aliased edges via 2x2 supersample
function inRoundRect(x, y, x0, y0, x1, y1, rad) {
  let cx = x, cy = y;
  if (x < x0 + rad && y < y0 + rad) { cx = x0 + rad; cy = y0 + rad; }
  else if (x > x1 - rad && y < y0 + rad) { cx = x1 - rad; cy = y0 + rad; }
  else if (x < x0 + rad && y > y1 - rad) { cx = x0 + rad; cy = y1 - rad; }
  else if (x > x1 - rad && y > y1 - rad) { cx = x1 - rad; cy = y1 - rad; }
  else return (x >= x0 && x <= x1 && y >= y0 && y <= y1) ? 1 : 0;
  const d = Math.hypot(x - cx, y - cy);
  return d <= rad ? 1 : 0;
}

function lerp(a, b, t) { return a + (b - a) * t; }

function drawRoundRect(x0, y0, x1, y1, rad, colorFn) {
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      let cov = 0;
      for (let sy = 0; sy < 2; sy++)
        for (let sx = 0; sx < 2; sx++)
          cov += inRoundRect(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2, x0, y0, x1, y1, rad);
      cov /= 4;
      if (cov <= 0) continue;
      const c = colorFn(x, y);
      set(x, y, c[0], c[1], c[2], Math.round(255 * cov * (c[3] == null ? 1 : c[3])));
    }
  }
}

// 1) Tile: indigo vertical gradient, rounded
const TOP = [49, 46, 129], BOT = [99, 102, 241];   // #312e81 -> #6366f1
drawRoundRect(8, 8, 248, 248, 56, (x, y) => {
  const t = (y - 8) / 240;
  return [Math.round(lerp(TOP[0], BOT[0], t)),
          Math.round(lerp(TOP[1], BOT[1], t)),
          Math.round(lerp(TOP[2], BOT[2], t)), 1];
});

// 2) White document page
drawRoundRect(78, 58, 178, 198, 12, () => [255, 255, 255, 1]);
// folded corner (indigo accent triangle, top-right)
for (let y = 58; y < 92; y++)
  for (let x = 144; x < 178; x++)
    if ((x - 144) + (y - 58) > 34) set(x, y, 165, 180, 252, 1); // #a5b4fc

// 3) Accent lines on the page (the "invoice" rows)
const ACC = [67, 56, 202];        // #4338ca
drawRoundRect(94, 104, 150, 112, 4, () => [...ACC, 1]);   // title bar
drawRoundRect(94, 126, 162, 132, 3, () => [203, 207, 230, 1]);
drawRoundRect(94, 142, 162, 148, 3, () => [203, 207, 230, 1]);
drawRoundRect(94, 158, 138, 164, 3, () => [203, 207, 230, 1]);
// total chip
drawRoundRect(120, 176, 162, 188, 5, () => [...ACC, 1]);

// ---- PNG encode (color type 6, 8-bit RGBA) ----
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0, 0);
  return Buffer.concat([len, t, data, crc]);
}
function crc32(b) {
  let c = ~0;
  for (let i = 0; i < b.length; i++) {
    c ^= b[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
  }
  return ~c;
}
const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0; // filter: none
  buf.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
}
const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);

const buildDir = path.join(__dirname, "..", "build");
fs.mkdirSync(buildDir, { recursive: true });
fs.writeFileSync(path.join(buildDir, "icon.png"), png);     // installer (electron-builder)
fs.writeFileSync(path.join(__dirname, "..", "src", "icon.png"), png); // runtime window icon (packaged via src/**)
console.log("Wrote build/icon.png + src/icon.png (" + png.length + " bytes)");
