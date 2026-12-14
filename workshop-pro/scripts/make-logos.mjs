// Erzeugt das S.OS-Logo (eigenes „unmögliches Dreieck“ / Penrose-Dreieck, frei verwendbare geometrische Figur)
// in allen Designs: public/logos/*.svg, public/icon.svg, build/icon.{svg,png,ico}, build/splash.bmp,
// electron/icons/*.{png,ico}. Aufruf: node scripts/make-logos.mjs (braucht Playwright/Chromium zum Rastern).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// ── Geometrie: Dreiecksgitter, Seitenlänge N, drei Balken der Breite 2 (je zwei sichtbare Flächen) ──────────
const N = 9;
const rot = ([a, b]) => [N - a - b, a]; // 120°-Drehung um den Mittelpunkt
const BASE = [[[0, 0], [7, 0], [6, 1], [0, 1]], [[1, 2], [2, 2], [2, 7], [1, 8]]]; // eine Flächenart (zwei Teile)
const shades = [BASE];
for (let k = 1; k < 3; k++) shades.push(shades[k - 1].map((poly) => poly.map(rot)));
const H = (N * Math.sqrt(3)) / 2;
const xy = ([a, b]) => [a + b / 2, H - (b * Math.sqrt(3)) / 2];

/** Dreieck als SVG-Gruppe: Mitte (cx, cy), Breite w; fills = [Fläche 0, 1, 2]; Punkt in der Öffnung (der „.“ aus S.OS). */
function penrose({ cx = 256, cy = 266, w = 330, fills, stroke, strokeW = 0, dot }) {
  const s = w / N, ox = cx - w / 2, oy = cy - (H * s) / 2 - (H * s) * 0.04;
  const P = (p) => { const [x, y] = xy(p); return `${(ox + x * s).toFixed(1)},${(oy + y * s).toFixed(1)}`; };
  const line = stroke ? ` stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"` : '';
  const polys = shades.flatMap((g, k) => g.map((poly) => `<polygon points="${poly.map(P).join(' ')}" fill="${fills[k]}"${line || ` stroke="${fills[k]}" stroke-width="1" stroke-linejoin="round"`}/>`));
  const [dx, dy] = xy([3, 3]);
  const d = dot ? `<circle cx="${(ox + dx * s).toFixed(1)}" cy="${(oy + dy * s).toFixed(1)}" r="${(0.42 * s).toFixed(1)}" fill="${dot}"/>` : '';
  return `<g>${polys.join('')}${d}</g>`;
}

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inner}</svg>`;
const white = ['rgba(255,255,255,.74)', 'rgba(255,255,255,.46)', '#ffffff'];

const LOGOS = {
  profi: svg(`<rect width="512" height="512" rx="96" fill="#14171c"/>${penrose({ fills: ['#f59e0b', '#b45309', '#fcd34d'], dot: '#f59e0b' })}`),
  glas: svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f5c29"/><stop offset=".55" stop-color="#2f9e2f"/><stop offset="1" stop-color="#8ccf2d"/></linearGradient><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="c"><rect width="512" height="512" rx="128"/></clipPath></defs><style>@keyframes shine{0%,70%{transform:translateX(-520px) skewX(-20deg)}100%{transform:translateX(620px) skewX(-20deg)}}.shine{animation:shine 6s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.shine{animation:none;opacity:0}}</style><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#g)"/><rect class="shine" x="0" y="0" width="160" height="512" fill="url(#s)"/><path d="M0 0h512v210C380 250 150 250 0 190z" fill="url(#h)"/></g><rect x="6" y="6" width="500" height="500" rx="122" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6"/>${penrose({ fills: white, dot: '#fff' })}`),
  original: svg(`<rect x="8" y="8" width="496" height="496" rx="96" fill="#f4f2ee" stroke="#d9d3c7" stroke-width="10"/><g stroke="#c9c1b2" stroke-width="2"><path d="M40 112h432M40 400h432M56 40v432M456 40v432"/></g>${penrose({ fills: ['#e08a3c', '#a64f0a', '#fdf1df'], stroke: '#a64f0a', strokeW: 6, dot: '#a64f0a' })}`),
  werkstatt: svg(`<defs><pattern id="w" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="56" height="56" fill="#151515"/><rect width="28" height="56" fill="#ff8c42"/></pattern><clipPath id="c"><rect width="512" height="512" rx="28"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="#1d1d1f"/><rect y="424" width="512" height="88" fill="url(#w)"/></g><rect x="6" y="6" width="500" height="500" rx="24" fill="none" stroke="#3d3d41" stroke-width="12"/><g fill="#5a5a5f"><circle cx="48" cy="48" r="12"/><circle cx="464" cy="48" r="12"/></g>${penrose({ cy: 236, w: 300, fills: ['#ff8c42', '#b35a1f', '#ffc08f'], dot: '#ff8c42' })}`),
  kontrast: svg(`<rect width="512" height="512" rx="48" fill="#000"/><rect x="14" y="14" width="484" height="484" rx="36" fill="none" stroke="#fff" stroke-width="12"/>${penrose({ fills: ['#ffd60a', '#6b6b6b', '#ffffff'], dot: '#ffd60a' })}`),
  hand: svg(`<path d="M40 28C150 14 372 20 474 34c16 120 18 330 2 444-118 16-330 14-440 2C22 360 20 150 40 28z" fill="#fffdf7" stroke="#23211d" stroke-width="12" stroke-linejoin="round"/><g stroke="#1f5a9e" stroke-opacity="0.16" stroke-width="3"><path d="M40 128h436M40 208h440M38 288h442M38 368h440M120 30v452M200 26v458M280 24v460M360 26v458"/></g>${penrose({ w: 320, fills: ['#f2c14e', '#1f5a9e', '#fff0a8'], stroke: '#23211d', strokeW: 9, dot: '#23211d' })}`),
  ozean: svg(`<defs><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4cc9e6"/><stop offset="1" stop-color="#0a6680"/></linearGradient><clipPath id="c"><rect width="512" height="512" rx="176"/></clipPath></defs><style>@keyframes wave{from{transform:translateX(0)}to{transform:translateX(-256px)}}.wave{animation:wave 7s linear infinite}@media (prefers-reduced-motion:reduce){.wave{animation:none}}</style><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#o)"/><path class="wave" d="M0 410q64-36 128 0t128 0 128 0 128 0 128 0 128 0v120H0z" fill="#fff" fill-opacity=".22"/><path class="wave" style="animation-duration:11s" d="M0 440q64-30 128 0t128 0 128 0 128 0 128 0 128 0v90H0z" fill="#04161d" fill-opacity=".18"/></g>${penrose({ w: 300, cy: 250, fills: white, dot: '#fff' })}`),
};

// ── Dateien schreiben ──────────────────────────────────────────────────────────────────────────────────────
for (const [id, s] of Object.entries(LOGOS)) writeFileSync(`public/logos/${id}.svg`, s);
writeFileSync('public/icon.svg', LOGOS.profi);
writeFileSync('build/icon.svg', LOGOS.profi);

/** ICO mit eingebetteten PNG-Bildern (seit Windows Vista unterstützt). */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(([size, buf], i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...pngs.map(([, b]) => b)]);
}
/** 24-Bit-BMP (unten nach oben, Zeilen auf 4 Byte aufgefüllt) aus RGBA-Daten. */
function bmp(w, h, rgba) {
  const row = Math.ceil((w * 3) / 4) * 4, size = 54 + row * h, b = Buffer.alloc(size);
  b.write('BM', 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14);
  b.writeInt32LE(w, 18); b.writeInt32LE(h, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
  b.writeUInt32LE(row * h, 34); b.writeInt32LE(3780, 38); b.writeInt32LE(3780, 42);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((h - 1 - y) * w + x) * 4, d = 54 + y * row + x * 3;
    b[d] = rgba[s + 2]; b[d + 1] = rgba[s + 1]; b[d + 2] = rgba[s];
  }
  return b;
}

const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
async function png(svgText, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent"><style>*{animation:none!important}</style><img src="data:image/svg+xml;base64,${Buffer.from(svgText).toString('base64')}" width="${size}" height="${size}" style="display:block"></body></html>`);
  await page.waitForTimeout(50);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
const SIZES = [16, 24, 32, 48, 64, 128, 256];
for (const [id, s] of Object.entries(LOGOS)) {
  const imgs = [];
  for (const z of SIZES) imgs.push([z, await png(s, z)]);
  writeFileSync(`electron/icons/${id}.png`, imgs.at(-1)[1]);
  writeFileSync(`electron/icons/${id}.ico`, ico(imgs));
  if (id === 'profi') {
    writeFileSync('build/icon.ico', ico(imgs));
    writeFileSync('build/icon.png', await png(s, 512));
  }
}
// Entpack-Bild der portablen EXE (480 × 280)
await page.setViewportSize({ width: 480, height: 280 });
await page.setContent(`<html><body style="margin:0;width:480px;height:280px;background:radial-gradient(circle at 50% 40%,#1d2a22 0,#15181c 60%);font-family:'DejaVu Sans',system-ui,sans-serif;color:#eef0f2;display:flex;flex-direction:column;align-items:center;justify-content:center">
<img src="data:image/svg+xml;base64,${Buffer.from(LOGOS.profi).toString('base64')}" width="96" height="96" style="border-radius:18px">
<div style="font-size:30px;font-weight:700;margin-top:18px">S<span style="color:#f59e0b">.OS</span></div>
<div style="font-size:15px;color:#b8bec6;margin-top:14px">wird entpackt und gestartet …</div></body></html>`);
await page.waitForTimeout(100);
const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 480, height: 280 } });
// PNG → RGBA über ein Canvas im Browser dekodieren
await page.setContent('<html><body></body></html>');
const data = await page.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  return Array.from(x.getImageData(0, 0, img.width, img.height).data);
}, shot.toString('base64'));
writeFileSync('build/splash.bmp', bmp(480, 280, Buffer.from(data)));
await browser.close();
console.log('Logos geschrieben:', Object.keys(LOGOS).join(', '));
