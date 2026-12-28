/* ============================================================================
 * W001 · K17 web simulator core
 * Ports the drawing/behaviour logic of k17spectrum.c (V265001) to canvas.
 * Logical screen 1020x240 (firmware 1024x240, SX = 1020/1024).
 * ========================================================================== */
"use strict";

/* ---------------- geometry (k17spectrum.c) ---------------- */
const W = 1020, H = 240;
const SX = W / 1024, SY = 1;
const NB = 24, ROWS = 9;
const G_XL = 51.5, G_XR = 522.5, G_HALF = 432.0, G_COLW = 18.0, G_ROWH = 18.0;
const G_Y1 = 220.0, G_Y0 = G_Y1 - ROWS * G_ROWH, G_SL = 32.0, G_SR = 503.0, G_SW = 18.0;
/* v403 strip_dx: centres the R strip on the exact screen centre (computed below) */
function strip_dx() {
  const sw = Math.round(G_SW * SX);
  const r0 = Math.round(G_SR * SX) - 1;      /* ui_dx == 0 during the probe */
  const cur = r0 + sw * 0.5 - 0.5;
  return Math.round(((W - 1) * 0.5) - cur);
}
const XSHIFT = strip_dx();
const G_EDGES = [20, 26.67043, 35.56559, 47.42747, 63.24555, 84.33930, 112.46827, 149.97884, 200,
  266.70429, 355.65588, 474.27474, 632.45553, 843.39301, 1124.68265, 1500, 2000,
  2667.0429, 3556.5588, 4742.7474, 6324.5553, 8433.9301, 11246.8265, 15000, 20000];
const K_WDB = [-12.07, -8.71, -6.04, -4.08, -2.74, -1.88, -1.36, -1.06, -0.88, -0.77, -0.70, -0.62,
  -0.45, -0.05, 0.79, 1.90, 2.74, 3.14, 3.29, 3.33, 3.35, 3.35, 3.35, 3.35];
const G_FREQ_COLS = [0, 4, 8, 12, 16, 20, 23];
const G_FREQ_LAB = ["20", "66", "220", "740", "2.5k", "8.2k", "20k"];
const G_DB_TICKS = [-3, -21, -39, -57];
const PK_LO = -25, PK_HI = 3;
const SPEC_FADE_MS = 5000;
const FW_COLS = 24, FW_NC = 48;
const FC = [0xe72129, 0xffd60a, 0x22c55e, 0x4ac7e0, 0xb07cff, 0xff9a3c];
const TPL_BIG = [
  { n: 1, off: [[0, 0]] },
  { n: 5, off: [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1]] },
  { n: 12, off: [[0, 1], [-1, 0], [1, 0], [-1, 1], [-1, -1], [1, -1], [1, 1], [0, 2], [-2, 0], [0, -1], [0, -2], [2, 0]] },
  { n: 16, off: [[-1, 1], [-1, -1], [1, -1], [1, 1], [0, 2], [-2, 0], [0, -2], [2, 0], [-2, 2], [2, 2], [-2, -2], [2, -2], [0, 3], [-3, 0], [0, -3], [3, 0]] },
  { n: 8, off: [[-2, 2], [2, 2], [-2, -2], [2, -2], [0, 3], [-3, 0], [0, -3], [3, 0]] }
];
const TPL_SMALL = [
  { n: 1, off: [[0, 0]] },
  { n: 5, off: [[0, 0], [0, -1], [-1, 0], [1, 0], [0, 1]] },
  { n: 12, off: [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [-1, 1], [1, 1], [1, -1], [0, 2], [-2, 0], [0, -2], [2, 0]] },
  { n: 8, off: [[-1, -1], [-1, 1], [1, 1], [1, -1], [0, 2], [-2, 0], [0, -2], [2, 0]] }
];
const ROW_PAL = [0x5F6B3A, 0x6B7742, 0x7A8448, 0xA88F3E, 0xB89A45, 0xB06A32, 0xBC7538, 0x8E3B2C, 0x9C4333];
const ROW_PAL_SILVER = [0x8BAC25, 0x9DBD2C, 0xB5D02E, 0xFFC300, 0xFFBC00, 0xFF7100, 0xFF7600, 0xDE2200, 0xF22500];

/* ---------------- themes (SPEC_W001 + firmware tables) ---------------- */
const THEMES = [
  { name: "复古橙", sbg: 0xda822b, sink: 0x3b2408, bg: 0xda822b, ink: 0x3b2408, dark: false, tech: false },
  { name: "科技灰", sbg: 0x252627, sink: 0xc4cbd1, bg: 0x000000, ink: 0xffffff, dark: true,  tech: true, line: 0x3fa9ff },
  { name: "天水青", sbg: 0x051212, sink: 0x50cfd0, bg: 0x051212, ink: 0x50cfd0, dark: true,  tech: false },
  { name: "珊瑚橙", sbg: 0x1c100e, sink: 0xf2853c, bg: 0x1c100e, ink: 0xf2853c, dark: true,  tech: false },
  { name: "深海蓝", sbg: 0x1f2a49, sink: 0xffffff, bg: 0x1f2a49, ink: 0xffffff, dark: true,  tech: false },
  { name: "冰川银", sbg: 0xe5e5e5, sink: 0x333333, bg: 0xe5e5e5, ink: 0x333333, dark: false, tech: false },
  { name: "湖光青", sbg: 0x88eebd, sink: 0x333333, bg: 0x88eebd, ink: 0x333333, dark: false, tech: false }
];
const THEME_COL = [0xfeb866, 0x545454, 0x3ee4e5, 0xe55e1e, 0x3e4e7c, 0xc5c5c5, 0x60e0a5];
const ACCENT = 0xffd23f;

function themeOf(t) { return THEMES[t]; }
function themeLine(t) { return THEMES[t].line || THEMES[t].ink; }
function themeShOn(t) { return t !== 1; }
function curPal(t) {
  if (t === 5) return ROW_PAL_SILVER;
  const bg = THEMES[t].bg;
  const r = (bg >> 16) & 255, g = (bg >> 8) & 255, b = bg & 255;
  if ((g > r + 15 && g > b + 15) || (b > r + 15 && b > g + 10)) return ROW_PAL_SILVER;
  return ROW_PAL;
}

/* ---------------- colour / math helpers ---------------- */
const clampf = (v, a, b) => (v < a ? a : (v > b ? b : v));
function css(c) { return "#" + c.toString(16).padStart(6, "0"); }
function blend(bg, fg, a) {
  const br = (bg >> 16) & 255, bgg = (bg >> 8) & 255, bb = bg & 255;
  const fr = (fg >> 16) & 255, fgg = (fg >> 8) & 255, fb = fg & 255;
  const r = Math.round(br * (1 - a) + fr * a), g = Math.round(bgg * (1 - a) + fgg * a), b = Math.round(bb * (1 - a) + fb * a);
  return ((r << 16) | (g << 8) | b) >>> 0;
}
function lerpcol(a, b, f) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg2 = (b >> 8) & 255, bb2 = b & 255;
  return ((Math.round(ar + (br - ar) * f) << 16) | (Math.round(ag + (bg2 - ag) * f) << 8) | Math.round(ab + (bb2 - ab) * f)) >>> 0;
}
function grad_col_y(yl) {
  let sf = (G_Y1 - yl) / (G_Y1 - G_Y0); sf = clampf(sf, 0, 1);
  return sf < 0.5 ? lerpcol(0x22c55e, 0xffd60a, sf / 0.5) : lerpcol(0xffd60a, 0xe72129, (sf - 0.5) / 0.5);
}
function dbToY(db) { return G_Y1 - (clampf(db, -57, -3) + 57) / 54 * (G_Y1 - G_Y0); }
/* v406: 1.18x contrast around -30 dB */
function spec_amp_map(db) {
  let u = clampf((clampf(db, -57, -3) + 57) / 54, 0, 1);
  u = 0.5 + (u - 0.5) * 1.18;
  return clampf(u, 0, 1);
}
function spec_disp_y(db) { return G_Y1 - spec_amp_map(db) * (G_Y1 - G_Y0); }
/* PK scale: 0 dB line at 25% from top; +3..0 linear; 0..-25 log below */
function pkFracTop(db) {
  if (db >= 0) { let d = clampf((PK_HI - db) / PK_HI, 0, 1); return 0.25 * d; }
  let x = clampf(-db, 0, 25);
  return 0.25 + 0.75 * Math.log(1 + x) / Math.log(26);
}
function pkToY(db) { return G_Y0 + pkFracTop(db) * (G_Y1 - G_Y0); }
/* deterministic hash (firmware rz_hash01) */
function hash01(a, b, c) {
  let x = (a ^ (b * 0x9E3779B9) ^ (c * 0x85EBCA6B)) >>> 0;
  x ^= x >>> 16; x = (x * 0x7FEB352D) >>> 0; x ^= x >>> 15; x = (x * 0x846CA68B) >>> 0; x ^= x >>> 16;
  return (x & 0xFFFFFF) / 0x1000000;
}

/* ---------------- drawing primitives (screen logical px) ---------------- */
const FS = '600 11px "Segoe UI", system-ui, sans-serif';
const FS2 = '600 12px "Segoe UI", system-ui, sans-serif';
const FM = '700 18px "Segoe UI", system-ui, sans-serif';
const FB = '700 15px "Segoe UI", system-ui, sans-serif';

function txt(g, s, x, ytop, font, color, align) {
  g.font = font;
  g.textAlign = align === 1 ? "center" : (align === 2 ? "right" : "left");
  g.textBaseline = "top";
  g.fillStyle = css(color);
  g.fillText(s, x, ytop);
}
function txtShadow(g, s, x, ytop, font, color, align, shadow) {
  txt(g, s, x + 1, ytop + 1, font, shadow, align);
  txt(g, s, x, ytop, font, color, align);
}
function hline(g, x0, x1, y, c) { g.fillStyle = css(c); g.fillRect(x0, y, x1 - x0 + 1, 1); }
function vline(g, x, y0, y1, c) { g.fillStyle = css(c); g.fillRect(x, y0, 1, y1 - y0 + 1); }
function frect(g, x, y, w, h, c) { g.fillStyle = css(c); g.fillRect(x, y, w, h); }
function rrPath(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function strokeRr(g, x, y, w, h, r, lw, rgb, alpha) {
  rrPath(g, x, y, w, h, r);
  g.strokeStyle = css(rgb);
  g.globalAlpha = alpha; g.lineWidth = lw; g.stroke(); g.globalAlpha = 1;
}
/* capsule (round-cap) seven-seg, port of seg7_draw / rz_seg7_aa */
const SEG7_MASK = { "0": 63, "1": 6, "2": 91, "3": 79, "4": 102, "5": 109, "6": 125, "7": 7, "8": 127, "9": 111, "D": 94, "S": 109, "-": 64, " ": 0 };
function seg7(g, x, y, w, h, t, ch, on, off, alpha) {
  const m = SEG7_MASK[ch] || 0;
  const d = t * 0.45 / 1.41421356;
  const xa = x + t * 0.5 + d, xb = x + w - t * 0.5 - d;
  const cya = y + t * 0.5, cyg = y + h * 0.5, cyd = y + h - t * 0.5;
  const cxa = x + t * 0.5, cxb = x + w - t * 0.5;
  const ya1 = y + t * 0.5 + d, yb1 = y + h * 0.5 - d;
  const ya2 = y + h * 0.5 + d, yb2 = y + h - t * 0.5 - d;
  g.lineCap = "round"; g.lineWidth = t;
  const segM = (x0, y0, x1, y1, bit) => {
    g.strokeStyle = css(m & bit ? on : off);
    if (alpha !== undefined && alpha < 1) g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    if (alpha !== undefined && alpha < 1) g.globalAlpha = 1;
  };
  segM(xa, cya, xb, cya, 1); segM(xa, cyg, xb, cyg, 64); segM(xa, cyd, xb, cyd, 8);
  segM(cxa, ya1, cxa, yb1, 32); segM(cxb, ya1, cxb, yb1, 2);
  segM(cxa, ya2, cxa, yb2, 16); segM(cxb, ya2, cxb, yb2, 4);
}
/* masked (alpha) glyph blit: draw a coverage mask as tinted pixels */
function blitMask(g, mask, mw, mh, x0, y0, color, scale) {
  scale = scale || 1;
  const w = Math.ceil(mw * scale), h = Math.ceil(mh * scale);
  const tmp = document.createElement("canvas");
  tmp.width = mw; tmp.height = mh;
  const tc = tmp.getContext("2d");
  const id = tc.createImageData(mw, mh);
  const data = id.data;
  const r = (color >> 16) & 255, gg = (color >> 8) & 255, b = color & 255;
  for (let i = 0; i < mask.length; i++) {
    const a = mask[i];
    if (!a) continue;
    data[i * 4] = r; data[i * 4 + 1] = gg; data[i * 4 + 2] = b; data[i * 4 + 3] = a;
  }
  tc.putImageData(id, 0, 0);
  g.drawImage(tmp, x0, y0, w, h);
}
function rrectFill(g, x, y, w, h, r, rgb) {
  rrPath(g, x, y, w, h, r);
  g.fillStyle = css(rgb);
  g.fill();
}

/* ---------------- shared audio-band state (drives all 7 screens) ---------------- */
const bands = [new Float32Array(NB), new Float32Array(NB)];   /* dB, K-weighted, clamped -60..0 */
const peakv = [new Float32Array(NB), new Float32Array(NB)];
const noPush = [new Int32Array(NB), new Int32Array(NB)];
const vuLevel = [-60, -60];
const pkLevel = [-90, -90];
const pkFrac = [-1, -1];
let audioLiveMs = 0;   /* last time a non-silent frame arrived */

function update_vu_from_bands() {
  for (let s = 0; s < 2; s++) {
    let mx = -60;
    for (let i = 0; i < NB; i++) if (bands[s][i] > mx) mx = bands[s][i];
    let lv = vuLevel[s];
    if (mx >= lv) lv = mx; else { lv -= 1.5; if (lv < mx) lv = mx; }
    if (lv < -60) lv = -60; if (lv > 0) lv = 0;
    vuLevel[s] = lv;
  }
}
function pushPkLevel(s, pk) {
  let pl = pkLevel[s];
  if (pk >= pl) pl = pk; else { pl -= 1.5; if (pl < pk) pl = pk; }
  if (pl < -90) pl = -90; if (pl > 0) pl = 0;
  pkLevel[s] = pl;
  const tf = pkFracTop(pl);
  let prev = pkFrac[s];
  if (prev < 0) prev = tf;
  let cur;
  if (tf < prev) { cur = prev + (tf - prev) * 0.35; if (cur < prev - 0.065) cur = prev - 0.065; if (cur < tf) cur = tf; }
  else { cur = prev + 0.035; if (cur > tf) cur = tf; }
  if (cur < 0) cur = 0; if (cur > 1) cur = 1;
  pkFrac[s] = cur;
}
function feedBands(vl, vr) {
  /* raw dB per band, per channel -> K-weighted targets */
  for (let i = 0; i < NB; i++) {
    let dl = vl[i] + K_WDB[i]; if (dl !== dl) dl = -60; dl = clampf(dl, -60, 0);
    let dr = vr[i] + K_WDB[i]; if (dr !== dr) dr = -60; dr = clampf(dr, -60, 0);
    bands[0][i] = dl; bands[1][i] = dr;
    if (dl > peakv[0][i]) { peakv[0][i] = dl; noPush[0][i] = 0; }
    else if (++noPush[0][i] >= 50) { peakv[0][i] = dl; noPush[0][i] = 0; }
    if (dr > peakv[1][i]) { peakv[1][i] = dr; noPush[1][i] = 0; }
    else if (++noPush[1][i] >= 50) { peakv[1][i] = dr; noPush[1][i] = 0; }
  }
  update_vu_from_bands();
}
function feedSilence() {
  for (let i = 0; i < NB; i++) {
    bands[0][i] = -60; bands[1][i] = -60;
    if (++noPush[0][i] >= 50) { peakv[0][i] = -60; noPush[0][i] = 0; }
    if (++noPush[1][i] >= 50) { peakv[1][i] = -60; noPush[1][i] = 0; }
  }
  update_vu_from_bands();
}

/* ---------------- FFT (2048-point real, Hann) ---------------- */
const FFT_N = 2048;
const FFT_COS = new Float32Array(FFT_N / 2), FFT_SIN = new Float32Array(FFT_N / 2);
for (let i = 0; i < FFT_N / 2; i++) { FFT_COS[i] = Math.cos(-2 * Math.PI * i / FFT_N); FFT_SIN[i] = Math.sin(-2 * Math.PI * i / FFT_N); }
const HANN = new Float32Array(FFT_N);
for (let i = 0; i < FFT_N; i++) HANN[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / FFT_N));
const fftRe = new Float32Array(FFT_N), fftIm = new Float32Array(FFT_N);
function fft2048(re, im) {
  let n = FFT_N, mmax = 1;
  /* bit reversal */
  for (let i = 0, j = 0; i < n; i++) {
    if (j > i) { const t = re[i]; re[i] = re[j]; re[j] = t; const t2 = im[i]; im[i] = im[j]; im[j] = t2; }
    let m = n >> 1;
    while (m >= 1 && j >= m) { j -= m; m >>= 1; }
    j += m;
  }
  while (n > mmax) {
    const step = mmax << 1;
    const half = mmax;
    for (let m = 0; m < half; m++) {
      const wr = FFT_COS[m * (FFT_N / step) % (FFT_N / 2)], wi = FFT_SIN[m * (FFT_N / step) % (FFT_N / 2)];
      for (let i = m; i < FFT_N; i += step) {
        const j2 = i + half;
        const tr = re[j2] * wr - im[j2] * wi;
        const ti = re[j2] * wi + im[j2] * wr;
        re[j2] = re[i] - tr; im[j2] = im[i] - ti;
        re[i] += tr; im[i] += ti;
      }
    }
    mmax = step;
  }
}
const fftTmp = new Float32Array(FFT_N);
const bandPow = [new Float32Array(NB), new Float32Array(NB)];
/* full-scale sine at bin centre = 0 dBFS */
const FFT_SCALE = 16 / (FFT_N * FFT_N);
function spectrumFromWindow(x, out) {
  for (let i = 0; i < FFT_N; i++) { fftRe[i] = x[i] * HANN[i]; fftIm[i] = 0; }
  fft2048(fftRe, fftIm);
  for (let b = 0; b < NB; b++) out[b] = 0;
  for (let k = 1; k <= FFT_N / 2; k++) {
    const f = k * G.sampleRate / FFT_N;
    let b = 0;
    while (b < 23 && f >= G_EDGES[b + 1]) b++;
    if (f >= G_EDGES[0] && f < G_EDGES[24]) {
      const p = (fftRe[k] * fftRe[k] + fftIm[k] * fftIm[k]) * FFT_SCALE;
      out[b] += p;
    }
  }
}
function dbFromPower(bp) {
  const out = new Float32Array(NB);
  for (let i = 0; i < NB; i++) out[i] = bp[i] > 1e-12 ? 10 * Math.log10(bp[i]) : -60;
  return out;
}

/* ---------------- global state ---------------- */
const G = {
  now: 0, nowMs: 0,
  group: 2,                 /* 1 = audio source, 2 = demo */
  demoMode: "cycle",        /* cycle | fireworks | notify */
  cycleSub: "auto",         /* auto | spectrum | tape | vinyl */
  volume: 50, eqIdx: 0, dsdIdx: 1, inputIdx: 0,
  bodyColor: "silver",
  toneKind: null,           /* built-in tone id */
  fileName: null, fileDsd: false, fileRate: 0, fileIs441: false,
  sampleRate: 48000,
  fwActive: false, fwForced: false,
  lastDataMs: -1,
  bootMs: 0,
  synthSeed: 1234,
  scopeFrame: 0,
};
const INPUTS = [
  { name: "本地播放", icon: "media" }, { name: "USB DAC", icon: "uac" },
  { name: "蓝牙", icon: "bt" }, { name: "光纤", icon: "opt" }, { name: "同轴", icon: "coax" }
];
const EQ_NAMES = ["关闭", "爵士", "摇滚", "R&B", "Hip-Hop", "流行", "舞曲", "古典", "自定义1", "自定义2"];
const DSD_LABELS = ["DSD64", "DSD128", "DSD256", "DSD512"];
const DSD_RATES = ["2.8", "5.6", "11.2", "22.4"];

/* desired mode: 0 spectrum / 1 tape / 2 vinyl */
function globalDesiredMode() {
  if (G.group === 2) {
    if (G.demoMode === "fireworks" || G.demoMode === "notify") return 0;
    if (G.cycleSub === "spectrum") return 0;
    if (G.cycleSub === "tape") return 1;
    if (G.cycleSub === "vinyl") return 2;
    return -1; /* auto: machine cycles internally */
  }
  /* group 1: audio format decides */
  if (G.fileDsd) return 2;
  if (G.fileIs441) return 1;
  return 0;
}
const CYCLE_SEQ = [0, 1, 2];
const CYCLE_DWELL = [5000, 7000, 8000];
const CYCLE_NEXT = [1, 2, 0];

/* ---------------- per-screen mode machine (firmware mode_step port) ---------------- */
function mkMachine() {
  return { kind: 0, alpha: 1, phase: 0, t0: 0, timer: 0, ang: 0, want: 0, dwell: CYCLE_DWELL[0], cycleIdx: 0 };
}
function machineWant(m, devForce) {
  if (G.group === 2 && (G.demoMode === "fireworks" || G.demoMode === "notify")) return 0;
  if (devForce >= 0) return devForce;
  const w = globalDesiredMode();
  return w < 0 ? m.want : w;
}
function machineStep(m, devForce, dt) {
  const now = G.nowMs;
  const want = machineWant(m, devForce);
  const autoCycle = G.group === 2 && G.demoMode === "cycle" && G.cycleSub === "auto" && devForce < 0;
  const speed = m.kind === 2 ? 3.4907 : 1.4;
  if (m.kind === 0) {
    /* spectrum screen: no content alpha except fade phases */
    if (m.phase === 4) {
      m.alpha = 1 - (now - m.t0) / 350; if (m.alpha < 0) m.alpha = 0;
      if (m.alpha <= 0) {
        if (want !== 0) { m.kind = want; m.phase = 1; m.t0 = now; m.timer = 0; m.ang = 0; m.alpha = 0; m.want = want; m.cycleIdx = CYCLE_SEQ.indexOf(want); }
        else { m.phase = 5; m.t0 = now; m.alpha = 0; m.want = 0; }
      }
      return;
    }
    if (m.phase === 5) {
      m.alpha = (now - m.t0) / 900; if (m.alpha > 1) m.alpha = 1;
      if (m.alpha >= 1) { m.phase = 0; m.alpha = 1; m.dwell = CYCLE_DWELL[0]; }
      return;
    }
    if (want !== 0) {
      m.kind = want; m.phase = 1; m.t0 = now; m.timer = 0; m.ang = 0; m.alpha = 0; m.want = want;
      m.cycleIdx = CYCLE_SEQ.indexOf(want);
      return;
    }
    if (autoCycle) {
      m.dwell -= dt * 1000;
      if (m.dwell <= 0) {
        /* fade the spectrum out, then fade the next mode in */
        m.want = CYCLE_NEXT[0];
        m.phase = 4; m.t0 = now; m.alpha = 1;
      }
    }
    return;
  }
  /* kind 1/2 */
  if (m.phase === 1) {
    m.alpha = (now - m.t0) / 900; if (m.alpha > 1) m.alpha = 1;
    m.timer += dt; m.ang += speed * dt;
    if (m.alpha >= 1) { m.phase = 2; m.t0 = now; m.dwell = CYCLE_DWELL[m.kind]; }
    return;
  }
  if (m.phase === 2) {
    m.timer += dt; m.ang += speed * dt;
    let leave = false, nxt = want;
    if (want !== m.kind) { leave = true; }
    else if (autoCycle) {
      m.dwell -= dt * 1000;
      if (m.dwell <= 0) { nxt = CYCLE_NEXT[m.cycleIdx]; leave = true; }
    }
    if (leave) { m.want = nxt; m.phase = 4; m.t0 = now; }
    return;
  }
  if (m.phase === 4) {
    m.alpha = 1 - (now - m.t0) / 350; if (m.alpha < 0) m.alpha = 0;
    m.timer += dt; m.ang += speed * dt;
    if (m.alpha <= 0) {
      if (want === 0) { m.kind = 0; m.phase = 5; m.t0 = now; m.alpha = 0; m.want = 0; }
      else { m.kind = want; m.phase = 1; m.t0 = now; m.timer = 0; m.ang = 0; m.alpha = 0; m.want = want; m.cycleIdx = CYCLE_SEQ.indexOf(want); }
    }
    return;
  }
  /* phase 0 (paused): keep frozen */
}
/* ---------------- fireworks (fw_update port) ---------------- */
const FW = {
  grid: new Uint32Array(9 * 48),
  rockets: [], bursts: [], trails: [],
  t0: 0, last: 0, lastL: 0, lastR: 0,
  reset(now) {
    this.grid.fill(0);
    this.rockets.length = 0; this.bursts.length = 0; this.trails.length = 0;
    this.t0 = now; this.last = now; this.lastL = 0; this.lastR = 0;
  },
  shade(c, f) {
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    return ((Math.round(255 - (255 - r) * f) << 16) | (Math.round(255 - (255 - g) * f) << 8) | Math.round(255 - (255 - b) * f)) >>> 0;
  },
  spawn(ch) {
    if (this.rockets.length >= 16) return;
    const r = { ch, gc: ch * FW_COLS + ((Math.random() * FW_COLS) | 0), big: (Math.random() & 1) ? 1 : 0,
      color: FC[(Math.random() * 6) | 0], color2: 0, cy: 0, y: 0, seen: [false, false, false, false, false, false, false, false, false] };
    r.color2 = r.color;
    if (r.big) { for (let k = 0; k < 8; k++) { const cc = FC[(Math.random() * 6) | 0]; if (cc !== r.color) { r.color2 = cc; break; } } }
    r.cy = r.big ? (3 + ((Math.random() * 5) | 0)) : (2 + ((Math.random() * 7) | 0));
    r.tcol = FC[(Math.random() * 6) | 0];
    this.rockets.push(r);
  },
  update(now) {
    const tr = now - this.t0;
    let dt = (now - this.last) / 1000; if (dt < 0) dt = 0; if (dt > 0.1) dt = 0.1;
    this.last = now;
    if (tr - this.lastL > 1550) { this.lastL = tr; this.spawn(0); }
    if (tr - this.lastR > 1150) { this.lastR = tr; this.spawn(1); }
    const rockets = this.rockets;
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      r.y += 5.0 * dt;
      if (r.y >= r.cy) {
        if (this.bursts.length < 24) this.bursts.push({ gc: r.gc, ch: r.ch, cy: r.cy, big: r.big, color: r.color, color2: r.color2, start: tr });
        rockets[i] = rockets[rockets.length - 1]; rockets.pop(); i--;
      }
    }
    this.grid.fill(0);
    for (const r of rockets) {
      const lim = Math.floor(r.y);
      for (let j = 0; j < lim && j < 9; j++) {
        if (!r.seen[j]) {
          r.seen[j] = true;
          if (this.trails.length < 160) this.trails.push({ gc: r.gc, row: j, t0: tr, color: r.tcol });
        }
      }
    }
    let j2 = 0;
    for (let i = 0; i < this.trails.length; i++) {
      if (tr - this.trails[i].t0 < 1400) { if (j2 !== i) this.trails[j2] = this.trails[i]; j2++; }
    }
    this.trails.length = j2;
    for (const t of this.trails) {
      const age = tr - t.t0;
      const f = 1 - age / 1400;
      let fac = 0.25 + 0.6 * f; if (fac < 0.15) fac = 0.15;
      if (t.row >= 0 && t.row < 9) this.grid[t.row * 48 + t.gc] = this.shade(t.color, fac);
    }
    for (const r of rockets) {
      const rr = Math.floor(r.y);
      if (rr >= 0 && rr < 9) this.grid[rr * 48 + r.gc] = r.color;
    }
    let j3 = 0;
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      const n = ((tr - b.start) / 160) | 0;
      const fr = b.big ? TPL_BIG : TPL_SMALL;
      const nf = b.big ? 5 : 4;
      if (n < nf) {
        for (let k = 0; k < fr[n].n; k++) {
          const dc = fr[n].off[k][0], dr = fr[n].off[k][1];
          const c = b.gc + dc, r2 = b.cy + dr;
          if (c < b.ch * FW_COLS || c >= (b.ch + 1) * FW_COLS || r2 < 0 || r2 >= 9) continue;
          let col = b.color;
          if (b.big && dc !== 0 && Math.abs(dc) === Math.abs(dr)) col = b.color2;
          this.grid[r2 * 48 + c] = col;
        }
        if (j3 !== i) this.bursts[j3] = this.bursts[i]; j3++;
      }
    }
    this.bursts.length = j3;
  }
};
/* ---------------- notifications & popups ---------------- */
const NOTIFY_QUEUE = [
  { title: "U 盘已插入", sub: "FiiO_K17 · 2.0 TB", icon: "usb" },
  { title: "音量", sub: "75", icon: "vol" },
  { title: "蓝牙已连接", sub: "FiiO BT11", icon: "bt" },
  { title: "输入源已切换", sub: "USB DAC", icon: "in" },
  { title: "DSD 直通输出", sub: "DSD128 · 5.6 MHz", icon: "dsd" },
  { title: "固件已是最新", sub: "V265001", icon: "fw" }
];
const NOTIFY_CYCLE_MS = 2600, NOTIFY_GAP_MS = 700;
const Notify = {
  active: false, idx: 0, t0: 0, phase: 0,
  popup: null, popupT0: 0, popupKind: "",
  tick(now) {
    if (G.demoMode === "notify" && G.group === 2) {
      if (!this.t0) this.t0 = now;

      const cyc = NOTIFY_CYCLE_MS + NOTIFY_GAP_MS;
      const el = (now - this.t0) % cyc;
      this.active = el < NOTIFY_CYCLE_MS;
      if (this.active) {
        const seg = Math.floor((now - this.t0) / cyc);
        if (seg !== this.idx) this.idx = seg;
      }
    } else {
      this.active = false;
    }
    if (this.popup && now - this.popupT0 > 1600) this.popup = null;
  },
  show(kind, title, sub, icon) {
    this.popup = { title, sub, icon, kind };
    this.popupT0 = G.nowMs;
  },
  alpha() {
    if (!this.popup) return 0;
    const el = G.nowMs - this.popupT0;
    const aIn = clampf(el / 120, 0, 1), aOut = clampf((1600 - el) / 180, 0, 1);
    return Math.min(aIn, aOut);
  }
};

/* ---------------- synthetic demo data (group 2) ---------------- */
const Synth = {
  ph: [0, 0],
  tick(dt, tsec) {
    /* animated spectrum: moving humps + pulses, deterministic per tick */
    const g0 = Math.sin(tsec * 0.9);
    const g1 = Math.sin(tsec * 0.63 + 2.1);
    for (let s = 0; s < 2; s++) {
      const c1 = 5 + 9 * (1 + Math.sin(tsec * (0.21 + s * 0.05) + s * 1.7));
      const c2 = 14 + 5 * Math.sin(tsec * 0.42 + 2.0 + s * 0.9);
      for (let i = 0; i < NB; i++) {
        let v = -60;
        v = Math.max(v, -15 - 26 * Math.exp(-((i - c1) * (i - c1)) / 9) * (0.75 + 0.25 * g0));
        v = Math.max(v, -22 - 20 * Math.exp(-((i - c2) * (i - c2)) / 26) * (0.7 + 0.3 * g1));
        v = Math.max(v, -52 + 6 * Math.sin(tsec * 7 + i * 1.3 + s * 3.1) * (0.4 + 0.6 * Math.sin(tsec * 3.1 + i)));
        if ((Math.floor(tsec * 2 + i * 0.13 + s * 1.7) % 5) === 0 && (tsec % 1) < 0.09) v = Math.max(v, -6 - i * 0.4);
        bands[s][i] = clampf(v, -60, 0);
        if (v > peakv[s][i]) { peakv[s][i] = v; noPush[s][i] = 0; }
        else if (++noPush[s][i] >= 50) { peakv[s][i] = v; noPush[s][i] = 0; }
      }
    }
    update_vu_from_bands();
    const pL = -4 - 14 * Math.abs(Math.sin(tsec * 1.1)), pR = -5 - 13 * Math.abs(Math.sin(tsec * 0.9 + 0.6));
    pushPkLevel(0, pL); pushPkLevel(1, pR);
  }
};

/* ---------------- audio engine ---------------- */
const AudioEng = {
  ctx: null, master: null, src: null, srcKind: null,
  anL: null, anR: null, bufL: null, bufR: null,
  noiseBufs: {},
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: "interactive" });
    G.sampleRate = this.ctx.sampleRate;
    this.master = this.ctx.createGain();
    const split = this.ctx.createChannelSplitter(2);
    this.anL = this.ctx.createAnalyser(); this.anL.fftSize = FFT_N; this.anL.smoothingTimeConstant = 0;
    this.anR = this.ctx.createAnalyser(); this.anR.fftSize = FFT_N; this.anR.smoothingTimeConstant = 0;
    this.master.connect(split);
    split.connect(this.anL, 0); split.connect(this.anR, 1);
    this.master.connect(this.ctx.destination);
    this.bufL = new Float32Array(FFT_N); this.bufR = new Float32Array(FFT_N);
    this.setVolume(G.volume);
  },
  setVolume(v) { if (this.master) this.master.gain.value = Math.pow(v / 100, 1.7); },
  stop() {
    if (this.src) { try { this.src.stop(); } catch (e) {} this.src.disconnect(); this.src = null; }
    this.srcKind = null;
  },
  playNode(node, kind) {
    this.stop();
    this.src = node;
    node.connect(this.master);
    node.start ? node.start() : null;
    this.srcKind = kind;
  },
  noise(type) {
    if (this.noiseBufs[type]) return this.noiseBufs[type];
    const sr = G.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    if (type === "white") {
      for (let i = 0; i < len; i++) { L[i] = Math.random() * 2 - 1; R[i] = Math.random() * 2 - 1; }
    } else {
      /* pink: Paul Kellet */
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        const p = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
        L[i] = p * 3.5; R[i] = p * 3.5;
      }
    }
    this.noiseBufs[type] = buf;
    return buf;
  },
  musicBuffer() {
    if (this.noiseBufs.music) return this.noiseBufs.music;
    const sr = G.sampleRate;
    const dur = 12, len = Math.floor(sr * dur);
    const buf = this.ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    /* simple synth loop: A minor-ish progression, saw bass + square arp + noise hats */
    const chord = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 220, 246.94]];
    const bassNote = [110, 87.31, 98, 82.41];
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const bar = Math.floor(t / 1.5) % 4, tt = (t % 1.5) / 1.5;
      const env = Math.min(1, tt * 12) * Math.exp(-tt * 2.6);
      let s = 0;
      /* arp: 8th notes */
      const step = Math.floor(t / 0.1875);
      const note = chord[bar][step % 3] * (step % 8 >= 4 ? 2 : 1);
      const st = (t % 0.1875) / 0.1875;
      const senv = Math.min(1, st * 30) * Math.exp(-st * 5);
      s += 0.10 * senv * (Math.sign(Math.sin(2 * Math.PI * note * t)) * 0.6 + 0.4 * Math.sin(2 * Math.PI * note * t));
      /* bass */
      s += 0.13 * env * Math.sin(2 * Math.PI * bassNote[bar] * t) * 0.9;
      /* hat */
      const ht = t % 0.75;
      if (ht < 0.03) s += (Math.random() * 2 - 1) * 0.09 * (1 - ht / 0.03);
      const v = Math.tanh(s * 1.8) * 0.5;
      L[i] = v * 0.85; R[i] = v * 0.75 + (i > 0 ? L[i - 1] * 0.1 : 0);
    }
    this.noiseBufs.music = buf;
    return buf;
  },
  playBuffer(buf, loop) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = !!loop;
    this.playNode(src, "buffer");
  },
  playTone(kind) {
    this.ensure();
    this.stop();
    G.fileDsd = false; G.fileIs441 = false; G.fileRate = 0; G.fileName = null;
    switch (kind) {
      case "1k": case "100": case "10k": {
        const f = kind === "1k" ? 1000 : kind === "100" ? 100 : 10000;
        const o = this.ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
        const g = this.ctx.createGain(); g.gain.value = 0.25;
        o.connect(g); this.playNode(g, "tone"); o.start();
        break;
      }
      case "white": case "pink": {
        this.playBuffer(this.noise(kind === "white" ? "white" : "pink"), true); break;
      }
      case "sweep": {
        const o = this.ctx.createOscillator(); o.type = "sine";
        const dur = 10;
        o.frequency.setValueAtTime(20, this.ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(20000, this.ctx.currentTime + dur);
        const g = this.ctx.createGain(); g.gain.value = 0.2;
        o.connect(g); this.playNode(g, "tone"); o.start();
        /* reschedule loop */
        const self = this;
        o.onended = () => { if (self.srcKind === "tone" && G.toneKind === "sweep" && self.src === g) self.playTone("sweep"); };
        break;
      }
      case "music": this.playBuffer(this.musicBuffer(), true); break;
      case "silence": {
        const g = this.ctx.createGain(); g.gain.value = 0;
        const o = this.ctx.createOscillator(); o.frequency.value = 440; o.connect(g);
        this.playNode(g, "silence"); o.start();
        break;
      }
    }
  },
  sample() {
    if (!this.ctx || !this.src) { feedSilence(); return; }
    this.anL.getFloatTimeDomainData(this.bufL);
    this.anR.getFloatTimeDomainData(this.bufR);
    spectrumFromWindow(this.bufL, bandPow[0]);
    spectrumFromWindow(this.bufR, bandPow[1]);
    const dL = dbFromPower(bandPow[0]), dR = dbFromPower(bandPow[1]);
    feedBands(dL, dR);
    /* time-domain VU / PK */
    let sumL = 0, sumR = 0, mxL = 0, mxR = 0;
    for (let i = 0; i < FFT_N; i++) {
      const al = Math.abs(this.bufL[i]), ar = Math.abs(this.bufR[i]);
      sumL += al; sumR += ar;
      if (al > mxL) mxL = al; if (ar > mxR) mxR = ar;
    }
    const vL = sumL > 0 ? 20 * Math.log10(sumL / FFT_N) - 3 : -90;
    const vR = sumR > 0 ? 20 * Math.log10(sumR / FFT_N) - 3 : -90;
    pushPkLevel(0, mxL > 0 ? 20 * Math.log10(mxL) : -90);
    pushPkLevel(1, mxR > 0 ? 20 * Math.log10(mxR) : -90);
    /* blend vu from both sources like firmware (max of band-vu and measured) */
    for (let s = 0; s < 2; s++) {
      const v = s ? vR : vL;
      if (v >= vuLevel[s]) vuLevel[s] = v; else { vuLevel[s] = Math.max(v, vuLevel[s] - 1.5); }
      if (vuLevel[s] < -60) vuLevel[s] = -60;
    }
    let mxBand = -60;
    for (let i = 0; i < NB; i++) { if (bands[0][i] > mxBand) mxBand = bands[0][i]; if (bands[1][i] > mxBand) mxBand = bands[1][i]; }
    if (this.srcKind !== "silence" && mxBand > -59.5) { audioLiveMs = G.nowMs; G.lastDataMs = G.nowMs; }
    else if (this.srcKind === "silence") { /* silence counts as no data */ }
  },
  async loadFile(file) {
    this.ensure();
    const name = file.name || "";
    const isDsd = /\.(dsf|dff)$/i.test(name) || /dsd/i.test(name.replace(/\.[a-z0-9]+$/i, ""));
    const arr = await file.arrayBuffer();
    try {
      const buf = await this.ctx.decodeAudioData(arr);
      this.stop();
      G.fileName = file.name;
      G.fileDsd = isDsd; G.fileIs441 = !isDsd && buf.sampleRate === 44100; G.fileRate = buf.sampleRate;
      G.toneKind = null;
      if (isDsd) {
        /* DSD cannot decode here -> synthetic scope demo + silent */
        const g = this.ctx.createGain(); g.gain.value = 0;
        const o = this.ctx.createOscillator(); o.frequency.value = 1000; o.connect(g);
        this.playNode(g, "silence"); o.start();
      } else {
        this.playBuffer(buf, true);
      }
      return true;
    } catch (e) {
      /* decode failed (incl. DSD) -> synthetic */
      this.stop();
      G.fileName = file.name;
      G.fileDsd = isDsd; G.fileIs441 = false; G.fileRate = 0;
      G.toneKind = null;
      const g = this.ctx.createGain(); g.gain.value = 0;
      const o = this.ctx.createOscillator(); o.frequency.value = 1000; o.connect(g);
      this.playNode(g, "silence"); o.start();
      return isDsd;
    }
  }
};

/* ---------------- per-device records ---------------- */
const Devices = [];
function makeDevice(themeIdx, forceMode) {
  return { t: themeIdx, force: forceMode, m: mkMachine(), canvas: null, ctx: null, menuPos: 0 };
}
