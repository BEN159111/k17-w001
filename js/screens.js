/* ============================================================================
 * W001 · screen renderers (spectrum / 44.1k tape / DSD vinyl / fireworks / notify)
 * Ports draw_dynamic / draw_mode_screen / dsd_right_zone / tg_topbar.
 * ========================================================================== */
"use strict";

/* ---------------- static caches ---------------- */
const staticSpec = [], staticTape = [], staticVinylDisc = [], staticVinylFg = [], staticVinylRZ = [];
const iconTints = [];

function mkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

/* ---------- spectrum static layer: bg + topbar bg + meter tracks ---------- */
function buildStaticSpec(t) {
  const th = THEMES[t];
  const c = mkCanvas(W, H), g = c.getContext("2d");
  const COL = th.ink, bg = th.bg;
  g.fillStyle = css(bg); g.fillRect(0, 0, W, H);
  g.fillStyle = css(th.sbg); g.fillRect(0, 0, W, 48);
  const track = blend(bg, COL, 0.18);
  const sy0 = Math.round(G_Y0), sy1 = Math.round(G_Y1);
  const sh = sy1 - sy0 + 1;
  const swpx = Math.round(G_SW * SX);
  for (let s = 0; s < 2; s++) {
    const sx = s ? G_SR : G_SL;
    const sx0 = Math.round(sx * SX) + XSHIFT - 1;
    frect(g, sx0, sy0, swpx, sh, track);
  }
  const colx = Math.round((G_XR + G_HALF + 19.5) * SX) + XSHIFT;
  const cw = Math.round(18 * SX);
  frect(g, colx, sy0, cw, sh, track);
  const y0db = Math.round(pkToY(0) * SY);
  if (y0db > sy0) frect(g, colx, sy0, cw, y0db - sy0, blend(bg, 0xe72129, 0.45));
  staticSpec[t] = c;
  return c;
}

/* ---------- icon tinting ---------- */
const ICON_SIZES = { wifi_c: [22, 16], vol: [25, 19], uac: [23, 23], media: [23, 23], bt: [23, 23], opt: [23, 23], coax: [23, 23] };
function tintIcon(t, name) {
  if (!iconTints[t]) iconTints[t] = {};
  if (iconTints[t][name]) return iconTints[t][name];
  const img = iconImg(name);
  const [iw, ih] = ICON_SIZES[name] || [23, 23];
  const c = mkCanvas(iw, ih), g = c.getContext("2d");
  try { g.drawImage(img, 0, 0, iw, ih); } catch (e) { return null; }
  g.globalCompositeOperation = "source-in";
  g.fillStyle = css(THEMES[t].sink);
  g.fillRect(0, 0, iw, ih);
  iconTints[t][name] = c;
  return c;
}

/* ---------- tape left art (smooth_tape.h port, 432x162) ---------- */
const TAPE_REELS = [
  { cx: 93.0, cy: 79.5, rf: 67.2, rp: 43.8, rh: 14.1, rimw: 3.00, hw0: 2.95, hw1: 1.50, hole: 5.70, rb: 8.60, br: 1.55, ns: 3, dr: 1, nb: 3, ph: 0.00 },
  { cx: 297.0, cy: 54.0, rf: 43.5, rp: 26.4, rh: 10.5, rimw: 2.60, hw0: 2.25, hw1: 1.15, hole: 3.70, rb: 5.70, br: 1.15, ns: 4, dr: 1, nb: 4, ph: 0.42 },
  { cx: 373.5, cy: 114.0, rf: 30.6, rp: 18.6, rh: 8.4, rimw: 2.40, hw0: 1.85, hw1: 0.98, hole: 2.90, rb: 4.25, br: 0.90, ns: 3, dr: 1, nb: 3, ph: 0.85 }
];
const TAPE_GLINT = [
  [ { rc: 37.95, hw: 1.45, off: 0.95, ha: 0.32, halo: 1 }, { rc: 37.95, hw: 1.30, off: 4.09159265, ha: 0.18, halo: 0 }, { rc: 29.85, hw: 1.00, off: 0.95, ha: 0.12, halo: 0 } ],
  [ { rc: 21.15, hw: 1.35, off: -1.10, ha: 0.36, halo: 1 }, null, null ],
  [ { rc: 13.95, hw: 1.20, off: 2.20, ha: 0.42, halo: 1 }, null, null ]
];
const TAPE_K17 = [["#.#", "#.#", "##.", "#.#", "#.#"], [".#.", "##.", ".#.", ".#.", "###"], ["###", "..#", ".#.", ".#.", ".#."]];

function tapeTangent(A, B, rbA, rbB) {
  /* external tangent points from circle A to B (rbA, rbB radii), pick the side away from centre */
  const dx = B.cx - A.cx, dy = B.cy - A.cy, d = Math.hypot(dx, dy);
  const th = Math.atan2(dy, dx);
  let co = (rbA - rbB) / d; co = clampf(co, -1, 1);
  const phi = Math.acos(co);
  for (const s of [0, 1]) {
    const a = th + (s === 0 ? phi : -phi);
    const ax = A.cx + rbA * Math.cos(a), ay = A.cy + rbA * Math.sin(a);
    return { a, ax, ay, bx: B.cx + rbB * Math.cos(a), by: B.cy + rbB * Math.sin(a) };
  }
}
function buildStaticTape(t) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t), acc = t === 1 ? ACCENT : inkc;
  const c = mkCanvas(432, 162), g = c.getContext("2d");
  g.fillStyle = css(bg); g.fillRect(0, 0, 432, 162);
  const k17col = blend(bg, inkc, t === 1 ? 80 / 255 : (th.dark ? 105 / 255 : 85 / 255));
  const groove = blend(bg, acc, 78 / 255), ribedge = blend(bg, acc, 108 / 255);
  const inner = blend(bg, inkc, 140 / 255), face = blend(bg, inkc, 220 / 255);
  /* 1. flange washes */
  for (const R of TAPE_REELS) {
    const grd = g.createRadialGradient(R.cx, R.cy, 0, R.cx, R.cy, R.rf - 1);
    grd.addColorStop(0, css(blend(bg, inkc, 0.028)));
    grd.addColorStop(1, css(blend(bg, inkc, 0.068)));
    g.fillStyle = grd;
    g.beginPath(); g.arc(R.cx, R.cy, R.rf - 1, 0, 7); g.fill();
  }
  /* 2. tape packs */
  for (const R of TAPE_REELS) {
    const grd = g.createRadialGradient(R.cx, R.cy, 0, R.cx, R.cy, R.rp);
    grd.addColorStop(0, css(blend(bg, acc, 0.44)));
    grd.addColorStop(1, css(blend(bg, acc, 0.60)));
    g.fillStyle = grd;
    g.beginPath(); g.arc(R.cx, R.cy, R.rp, 0, 7); g.fill();
    let gr = R.rp - 6.9;
    g.strokeStyle = css(groove); g.lineWidth = 1.1;
    while (gr > R.rh + 1.6) {
      g.beginPath(); g.arc(R.cx, R.cy, gr, 0, 7); g.stroke();
      gr -= 6.9;
    }
    g.strokeStyle = css(acc); g.lineWidth = 2.4;
    g.beginPath(); g.arc(R.cx, R.cy, R.rp - 1.2, 0, 7); g.stroke();
  }
  /* 3. tape loop (external tangents + wrap arcs) */
  const rb = TAPE_REELS.map(R => R.rp + 1.05);
  const P = [];
  const al = [];
  for (let i = 0; i < 3; i++) {
    const t2 = tapeTangent(TAPE_REELS[i], TAPE_REELS[(i + 1) % 3], rb[i], rb[(i + 1) % 3]);
    P.push(t2); al.push(t2.a);
  }
  g.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const seg = P[i];
    g.strokeStyle = css(ribedge); g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(seg.ax, seg.ay); g.lineTo(seg.bx, seg.by); g.stroke();
    g.strokeStyle = css(acc); g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(seg.ax, seg.ay); g.lineTo(seg.bx, seg.by); g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const R = TAPE_REELS[i];
    const aIn = al[(i + 2) % 3], aOut = al[i];
    let span = (aOut - aIn) % (2 * Math.PI); if (span < 0) span += 2 * Math.PI;
    g.strokeStyle = css(ribedge); g.lineWidth = 1.7;
    g.beginPath(); g.arc(R.cx, R.cy, rb[i], aIn, aIn + span); g.stroke();
    g.strokeStyle = css(acc); g.lineWidth = 0.9;
    g.beginPath(); g.arc(R.cx, R.cy, rb[i], aIn, aIn + span); g.stroke();
  }
  /* 4. flange rings */
  for (const R of TAPE_REELS) {
    g.strokeStyle = css(inkc); g.lineWidth = R.rimw;
    g.beginPath(); g.arc(R.cx, R.cy, R.rf - R.rimw * 0.5, 0, 7); g.stroke();
    g.strokeStyle = css(inner); g.lineWidth = 1.1;
    g.beginPath(); g.arc(R.cx, R.cy, R.rf - R.rimw - 2.4, 0, 7); g.stroke();
  }
  /* 5. hubs */
  for (const R of TAPE_REELS) {
    g.fillStyle = css(inkc);
    g.beginPath(); g.arc(R.cx, R.cy, R.rh, 0, 7); g.fill();
    g.fillStyle = css(face);
    g.beginPath(); g.arc(R.cx, R.cy, R.rh - 2.6, 0, 7); g.fill();
    g.fillStyle = css(bg);
    g.beginPath(); g.arc(R.cx, R.cy, R.hole, 0, 7); g.fill();
  }
  /* 6. K17 hard-pixel wordmark: buffer x192..224 y72..86 */
  for (let gi = 0; gi < 3; gi++) for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) {
    if (TAPE_K17[gi][r][i] === "#") {
      g.fillStyle = css(k17col);
      g.fillRect(192 + gi * 12 + i * 3, 72 + r * 3, 3, 3);
    }
  }
  staticTape[t] = c;
  return c;
}
function drawTapeDyn(g, t, ang, f) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t);
  const x0 = 57 + XSHIFT, y0 = 58;
  g.drawImage(staticTape[t], x0, y0);
  g.save();
  g.translate(x0, y0);
  for (let ri = 0; ri < 3; ri++) {
    const R = TAPE_REELS[ri];
    const om = 43.8 / R.rp;
    const a = ang * om * R.dr + R.ph;
    g.lineCap = "round";
    /* spokes */
    g.strokeStyle = css(inkc);
    for (let j = 0; j < R.ns; j++) {
      const th2 = j * 2 * Math.PI / R.ns + a;
      const r1 = R.rh - 1.0, r2 = R.rf - R.rimw - 1.8;
      g.lineWidth = (R.hw0 + R.hw1);
      g.beginPath();
      g.moveTo(R.cx + r1 * Math.cos(th2), R.cy + r1 * Math.sin(th2));
      g.lineTo(R.cx + r2 * Math.cos(th2), R.cy + r2 * Math.sin(th2));
      g.stroke();
    }
    /* bolt holes */
    g.fillStyle = css(bg);
    for (let j = 0; j < R.nb; j++) {
      const th2 = (j + 0.5) * 2 * Math.PI / R.nb + a;
      g.beginPath();
      g.arc(R.cx + R.rb * Math.cos(th2), R.cy + R.rb * Math.sin(th2), R.br, 0, 7);
      g.fill();
    }
    /* glints */
    for (let gi = 0; gi < 3; gi++) {
      const gl = TAPE_GLINT[ri][gi];
      if (!gl) continue;
      const th2 = a + gl.off;
      g.strokeStyle = css(blend(bg, 0xffffff, gl.halo ? 0.34 : 0.20));
      g.lineWidth = gl.hw * 2;
      g.beginPath(); g.arc(R.cx, R.cy, gl.rc, th2 - gl.ha, th2 + gl.ha); g.stroke();
    }
  }
  g.restore();
}

/* ---------- vinyl left art (smooth_vinyl.h port, 432x162) ---------- */
const SV_CX = 96.0, SV_CY = 81.0, SV_R = 75.0, SV_LBL_R = 30.45;
const SV_GROOVES = [
  [33.8, 1.00], [38.05, 0.52], [42.3, 0.92], [46.55, 0.52], [55.05, 0.92], [59.3, 0.52], [63.55, 1.00], [67.8, 0.46], [70.7, 0.30]
];
const SV_PX = 178.5, SV_PY = 30.5;
const SV_C1X = 170.674, SV_C1Y = 59.779, SV_C2X = 167.740, SV_C2Y = 90.715;
const SV_HCX = 143.117, SV_HCY = 126.499;
const SV_HX = -0.694658, SV_HY = 0.719340;
const SV_SX = 134.1, SV_SY = 135.85;
function buildStaticVinyl(t) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t), acc = t === 1 ? ACCENT : inkc;
  const darkb = th.dark;
  /* --- disc layer --- */
  const cd = mkCanvas(432, 162), gd = cd.getContext("2d");
  gd.fillStyle = css(bg); gd.fillRect(0, 0, 432, 162);
  const grd = gd.createRadialGradient(SV_CX, SV_CY, 0, SV_CX, SV_CY, SV_R);
  grd.addColorStop(0, css(blend(bg, inkc, darkb ? 0.15 : 0.905)));
  grd.addColorStop(1, css(blend(bg, inkc, darkb ? 0.08 : 0.83)));
  gd.fillStyle = grd;
  gd.beginPath(); gd.arc(SV_CX, SV_CY, SV_R, 0, 7); gd.fill();
  /* grooves */
  for (const [rg, wg] of SV_GROOVES) {
    gd.strokeStyle = css(darkb ? inkc : bg);
    gd.globalAlpha = (darkb ? 0.235 : 0.25) * wg;
    gd.lineWidth = Math.max(0.8, wg);
    gd.beginPath(); gd.arc(SV_CX, SV_CY, rg, 0, 7); gd.stroke();
    gd.globalAlpha = 1;
  }
  /* rim */
  if (darkb) {
    gd.strokeStyle = css(inkc); gd.globalAlpha = 0.26; gd.lineWidth = 1.3;
    gd.beginPath(); gd.arc(SV_CX, SV_CY, 71.55, 0, 7); gd.stroke();
    gd.globalAlpha = 0.42; gd.lineWidth = 2.7;
    gd.beginPath(); gd.arc(SV_CX, SV_CY, 73.65, 0, 7); gd.stroke();
    gd.globalAlpha = 1; gd.lineWidth = 1.3;
    gd.beginPath(); gd.arc(SV_CX, SV_CY, 73.95, 0, 7); gd.stroke();
  } else {
    gd.strokeStyle = css(blend(bg, inkc, 0.62)); gd.lineWidth = 1.1;
    gd.beginPath(); gd.arc(SV_CX, SV_CY, 71.45, 0, 7); gd.stroke();
    gd.strokeStyle = css(inkc); gd.lineWidth = 3.1;
    gd.beginPath(); gd.arc(SV_CX, SV_CY, 73.45, 0, 7); gd.stroke();
  }
  /* label */
  const lf = darkb ? blend(bg, inkc, 0.20) : blend(bg, inkc, 0.40);
  const lr = blend(lf, inkc, darkb ? 0.60 : 0.50);
  gd.fillStyle = css(lf);
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 28.05, 0, 7); gd.fill();
  gd.strokeStyle = css(lr); gd.lineWidth = 1.3;
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 25.25, 0, 7); gd.stroke();
  gd.strokeStyle = css(inkc); gd.lineWidth = 2.4;
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 29.25, 0, 7); gd.stroke();
  gd.fillStyle = css(inkc);
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 7.9, 0, 7); gd.fill();
  gd.fillStyle = css(bg);
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 5.4, 0, 7); gd.fill();
  gd.fillStyle = css(inkc);
  gd.beginPath(); gd.arc(SV_CX, SV_CY, 2.4, 0, 7); gd.fill();
  staticVinylDisc[t] = cd;

  /* --- foreground layer: tonearm / keys / K17 / fader track --- */
  const cf = mkCanvas(432, 162), gf = cf.getContext("2d");
  /* tonearm */
  gf.strokeStyle = css(inkc); gf.lineWidth = 2.6; gf.lineCap = "round";
  gf.beginPath();
  gf.moveTo(SV_PX, SV_PY);
  gf.bezierCurveTo(SV_C1X, SV_C1Y, SV_C2X, SV_C2Y, SV_HCX, SV_HCY);
  gf.stroke();
  /* pivot */
  gf.fillStyle = css(inkc);
  gf.beginPath(); gf.arc(SV_PX, SV_PY, 8, 0, 7); gf.fill();
  gf.fillStyle = css(bg);
  gf.beginPath(); gf.arc(SV_PX, SV_PY, 4, 0, 7); gf.fill();
  gf.fillStyle = css(inkc);
  gf.beginPath(); gf.arc(SV_PX, SV_PY, 1.6, 0, 7); gf.fill();
  /* headshell block: centre H, half 10.4 x 5.2, tangent at phi=44 */
  const angH = Math.atan2(SV_HY, SV_HX);
  gf.save();
  gf.translate(SV_HCX, SV_HCY); gf.rotate(angH);
  gf.fillStyle = css(inkc);
  gf.fillRect(-10.4, -5.2, 20.8, 10.4);
  gf.restore();
  /* finger ring + stylus */
  gf.strokeStyle = css(inkc); gf.lineWidth = 1.4;
  gf.beginPath(); gf.arc(SV_HCX + 4.6 * Math.cos(angH), SV_HCY + 4.6 * Math.sin(angH), 3.2, 0, 7); gf.stroke();
  gf.fillStyle = css(inkc);
  gf.beginPath(); gf.arc(SV_SX, SV_SY, 1.5, 0, 7); gf.fill();
  /* keys: 45 / 33(active) / DSD */
  const keys = [ [186, 120, 62, 27, "45"], [267, 120, 44, 27, "33"], [324, 120, 44, 27, "DSD"] ];
  for (const [kx, ky, kw, kh, digits] of keys) {
    const active = digits === "33";
    const lw = active ? 1.8 : 1.5;
    const e = lw * 0.5 + 0.4;
    const keyc = t === 1 ? acc : inkc;
    const bc = active ? keyc : inkc;
    const wash = active ? blend(bg, keyc, 0.085) : blend(bg, inkc, 0.055);
    gf.fillStyle = css(wash);
    rrPath(gf, kx + e, ky + e, kw - 2 * e, kh - 2 * e, 5.1);
    gf.fill();
    gf.strokeStyle = css(bc);
    gf.globalAlpha = active ? 0.95 : 0.60;
    gf.lineWidth = lw;
    rrPath(gf, kx + e, ky + e, kw - 2 * e, kh - 2 * e, 5.6);
    gf.stroke();
    gf.globalAlpha = 1;
    if (active) {
      gf.strokeStyle = css(keyc); gf.lineWidth = 1.6;
      gf.beginPath(); gf.moveTo(kx + 6, ky + kh + 3.2); gf.lineTo(kx + kw - 6, ky + kh + 3.2); gf.stroke();
    }
    const gw = 9.2, gh = 15.0, gap = 4.6;
    const tseg = active ? 2.5 : 2.0;
    const n = digits.length;
    const tot = n * gw + (n - 1) * gap;
    const gx = kx + kw * 0.5 - tot * 0.5, gy = ky + kh * 0.5 - gh * 0.5;
    const dc = active ? keyc : blend(bg, inkc, 0.88);
    const da = active ? 1.0 : 0.90;
    for (let i = 0; i < n; i++) seg7(gf, gx + i * (gw + gap), gy, gw, gh, tseg, digits[i], dc, blend(bg, inkc, 0.13), da);
  }
  /* K17 wordmark: buffer (201,74) */
  const k17col = blend(bg, inkc, t === 1 ? 80 / 255 : (darkb ? 105 / 255 : 85 / 255));
  gf.fillStyle = css(k17col);
  for (let gi = 0; gi < 3; gi++) for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) {
    if (TAPE_K17[gi][r][i] === "#") gf.fillRect(201 + gi * 12 + i * 3, 74 + r * 3, 3, 3);
  }
  /* fader track (firmware cells x126..141 y31..49 in buffer*3 → screen 435..483 / 151..207) */
  const trc = blend(bg, themeLine(t), 0.60);
  gf.fillStyle = css(trc);
  gf.fillRect(127 * 3, 33 * 3, 6, 3);
  gf.fillRect(127 * 3, 48 * 3, 6, 3);
  gf.strokeStyle = css(trc); gf.lineWidth = 3;
  gf.strokeRect(132 * 3 + 1.5, 32 * 3 + 1.5, 15 * 3 - 3, 17 * 3 - 3);
  gf.fillStyle = css(bg);
  gf.fillRect(133 * 3, 33 * 3, 13 * 3, 15 * 3);
  staticVinylFg[t] = cf;
  return [cd, cf];
}
function drawVinylDyn(g, t, ang) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t), acc = t === 1 ? ACCENT : inkc;
  const sheenCol = th.dark ? (t === 1 ? acc : inkc) : bg;
  const tickCol = t === 1 ? acc : inkc;
  const x0 = 57 + XSHIFT, y0 = 58;
  g.save();
  g.translate(x0 + SV_CX, y0 + SV_CY);
  g.rotate(ang);
  g.drawImage(staticVinylDisc[t], -SV_CX, -SV_CY);
  /* two sheen wedges + halo (alpha gradient, transparent toward label) */
  const a1 = (t === 1 ? 0.82 : (th.dark ? 0.70 : 0.66));
  const a2 = (t === 1 ? 0.14 : (th.dark ? 0.13 : 0.15));
  const rgba = (c, a) => "rgba(" + ((c >> 16) & 255) + "," + ((c >> 8) & 255) + "," + (c & 255) + "," + a.toFixed(3) + ")";
  for (let w = 0; w < 2; w++) {
    const c0 = 0.35 + w * Math.PI;
    const ha = w === 0 ? 0.55 : 0.42;
    const grd = g.createRadialGradient(0, 0, SV_LBL_R + 2, 0, 0, 70.2);
    grd.addColorStop(0, rgba(sheenCol, 0));
    grd.addColorStop(0.45, rgba(sheenCol, a1 * 0.9));
    grd.addColorStop(1, rgba(sheenCol, 0));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 70.2, c0 - ha, c0 + ha);
    g.closePath(); g.fill();
    /* soft halo wedge */
    const grd2 = g.createRadialGradient(0, 0, SV_LBL_R + 2, 0, 0, 66);
    grd2.addColorStop(0, rgba(sheenCol, 0));
    grd2.addColorStop(0.5, rgba(sheenCol, a2));
    grd2.addColorStop(1, rgba(sheenCol, 0));
    g.fillStyle = grd2;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 66, c0 + Math.PI * 0.85 - ha * 1.4, c0 + Math.PI * 0.85 + ha * 1.4);
    g.closePath(); g.fill();
  }
  /* dust specks (fixed polar angles, rotating with disc) */
  const th0 = [0.95, 2.85, 4.35, 5.35], rd = [50, 60, 42, 56];
  g.fillStyle = css(sheenCol);
  for (let i = 0; i < 4; i++) {
    g.globalAlpha = 0.32 + 0.06 * i;
    g.beginPath(); g.arc(rd[i] * Math.cos(th0[i]), rd[i] * Math.sin(th0[i]), 1.4, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  /* scratch arc */
  g.strokeStyle = css(sheenCol); g.globalAlpha = 0.30; g.lineWidth = 1.1; g.lineCap = "round";
  g.beginPath(); g.arc(0, 0, 58, 0.78 - 0.055, 0.78 + 0.055); g.stroke();
  g.globalAlpha = 1;
  /* label ticks */
  g.strokeStyle = css(tickCol); g.globalAlpha = 0.5; g.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + 0.9;
    g.beginPath(); g.arc(0, 0, 27, a - 0.105, a + 0.105); g.stroke();
  }
  g.globalAlpha = 1;
  g.restore();
  /* foreground + fader */
  g.drawImage(staticVinylFg[t], x0, y0);
  /* fader head (vol 0..100) */
  const vol = G.volume;
  const ktop = 33 + Math.round((100 - vol) / 100 * 11);
  const ky = 58 + ktop * 3;
  const kcol = t === 1 ? blend(bg, ACCENT, 0.88) : themeLine(t);
  rrectFill(g, 57 + XSHIFT + 129 * 3, ky, 33, 15, 7, kcol);
}

/* ---------- vinyl right zone: Primer scope + dials (dsd_right_zone port) ---------- */
const RZ_X = 526, RZ_Y = 58, RZ_W = 464, RZ_H = 162;
function buildStaticVinylRZ(t) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t);
  const c = mkCanvas(RZ_W, RZ_H), g = c.getContext("2d");
  g.fillStyle = css(bg); g.fillRect(0, 0, RZ_W, RZ_H);
  /* DSD script word */
  blitMask(g, RZ_DSD_WORD, RZ_DSD_W, RZ_DSD_H, 563 - RZ_X, 68 - RZ_Y, inkc);
  if (t === 1) {
    /* the script S (cols 30..50) is yellow in tech grey */
    const sub = RZ_DSD_WORD.subarray ? RZ_DSD_WORD : RZ_DSD_WORD;
    const cols = [30, 51];
    for (let j = 0; j < RZ_DSD_H; j++) {
      const m2 = RZ_DSD_WORD.slice(j * RZ_DSD_W + cols[0], j * RZ_DSD_W + cols[1]);
      blitMask(g, m2, cols[1] - cols[0], 1, 563 - RZ_X + cols[0], 68 - RZ_Y + j, ACCENT);
    }
  }
  /* primer word */
  blitMask(g, PRIMER_WORD, PRIMER_WORD_W, PRIMER_WORD_H, 870 - RZ_X, 68 - RZ_Y, inkc);
  /* scope frame + graticule (dsd_scope_frame) */
  strokeRr(g, 680 - RZ_X, 62 - RZ_Y, 156, 156, 4, 1.3, inkc, 0.58);
  {
    const BX0 = 679.5, BY0 = 61.5, S = 157.0, ins = 6.0, len = 11.0;
    const xs = [BX0 + ins, BX0 + S - ins, BX0 + ins, BX0 + S - ins];
    const ys = [BY0 + ins, BY0 + ins, BY0 + S - ins, BY0 + S - ins];
    const sx = [1, -1, 1, -1], sy = [1, 1, -1, -1];
    g.strokeStyle = css(inkc); g.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      g.globalAlpha = 0.95; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(xs[i] + sx[i] * len - RZ_X, ys[i] - RZ_Y); g.lineTo(xs[i] - RZ_X, ys[i] - RZ_Y); g.stroke();
      g.beginPath(); g.moveTo(xs[i] - RZ_X, ys[i] - RZ_Y); g.lineTo(xs[i] - RZ_X, ys[i] + sy[i] * len - RZ_Y); g.stroke();
    }
    const CX = 758.0, CY = 140.0;
    const DX = [CX - 39 + 0.5, CX + 0.5, CX + 39 + 0.5];
    const DY = [CY - 39 + 0.5, CY + 0.5, CY + 39 + 0.5];
    for (let i = 0; i < 3; i++) {
      const a = i === 1 ? 0.24 : 0.085;
      g.globalAlpha = a; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(DX[i] - RZ_X, BY0 + 7 - RZ_Y); g.lineTo(DX[i] - RZ_X, BY0 + S - 7 - RZ_Y); g.stroke();
      g.beginPath(); g.moveTo(BX0 + 7 - RZ_X, DY[i] - RZ_Y); g.lineTo(BX0 + S - 7 - RZ_X, DY[i] - RZ_Y); g.stroke();
      g.globalAlpha = 0.38; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(DX[i] - RZ_X, CY - 3.5 - RZ_Y); g.lineTo(DX[i] - RZ_X, CY + 3.5 - RZ_Y); g.stroke();
      g.beginPath(); g.moveTo(CX - 3.5 - RZ_X, DY[i] - RZ_Y); g.lineTo(CX + 3.5 - RZ_X, DY[i] - RZ_Y); g.stroke();
    }
    g.globalAlpha = 1;
  }
  /* dial arcs */
  g.strokeStyle = css(inkc); g.globalAlpha = 0.55; g.lineWidth = 1.3;
  for (const hx of [604, 912]) {
    g.beginPath();
    g.arc(hx - RZ_X, 194 - RZ_Y, 40, -190 * Math.PI / 180, 10 * Math.PI / 180, false);
    g.stroke();
  }
  g.globalAlpha = 1;
  staticVinylRZ[t] = c;
  return c;
}
let primerXY = null;
function primerData() {
  if (primerXY) return primerXY;
  const bin = atob(PRIMER_B64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  primerXY = new Int8Array(u8.buffer);
  return primerXY;
}
function drawDial(g, t, hx, hy, inkc, needlec, bg, isVol, dsdIdx, vol) {
  const R = 40, a0 = 190, a1 = -10, L = 33.5, lblR = 53;
  const rad = Math.PI / 180;
  g.lineCap = "round";
  const px = (hx, hy, r, deg) => [hx + r * Math.cos(deg * rad), hy - r * Math.sin(deg * rad)];
  if (!isVol) {
    for (let i = 0; i < 4; i++) {
      const th = a0 + (a1 - a0) * i / 3;
      const [x0, y0] = px(hx, hy, R, th), [x1, y1] = px(hx, hy, R - 6, th);
      g.strokeStyle = css(inkc); g.lineWidth = 1.3; g.globalAlpha = i === dsdIdx ? 1 : 0.13;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const th = a0 + (a1 - a0) * i / 3;
      const [x0, y0] = px(hx, hy, lblR, th);
      g.globalAlpha = i === dsdIdx ? 1 : 0.22;
      txt(g, DSD_RATES[i], x0, y0 - 6, FS2, inkc, 1);
      g.globalAlpha = 1;
    }
  } else {
    for (let i = 0; i <= 100; i += 5) {
      const major = i % 20 === 0;
      const th = a0 + (a1 - a0) * i / 100;
      const [x0, y0] = px(hx, hy, R, th), [x1, y1] = px(hx, hy, R - (major ? 6 : 3), th);
      g.strokeStyle = css(inkc); g.lineWidth = 1.3; g.globalAlpha = i <= vol ? 1 : 0.13;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i <= 100; i += 20) {
      const th = a0 + (a1 - a0) * i / 100;
      const [x0, y0] = px(hx, hy, lblR, th);
      g.globalAlpha = i <= vol ? 1 : 0.22;
      txt(g, String(i), x0, y0 - 6, FS2, inkc, 1);
      g.globalAlpha = 1;
    }
  }
  const th = isVol ? a0 + (a1 - a0) * vol / 100 : a0 + (a1 - a0) * dsdIdx / 3;
  const t2 = th * rad;
  const dx = Math.cos(t2), dy = -Math.sin(t2);
  const nx = -dy, ny = dx;
  g.fillStyle = css(needlec);
  g.beginPath();
  g.moveTo(hx + nx * 1.6, hy + ny * 1.6);
  g.lineTo(hx + dx * L, hy + dy * L);
  g.lineTo(hx - nx * 1.6, hy - ny * 1.6);
  g.closePath(); g.fill();
  g.beginPath(); g.arc(hx, hy, 4.8, 0, 7); g.fill();
  g.fillStyle = css(bg);
  g.beginPath(); g.arc(hx, hy, 1.9, 0, 7); g.fill();
  g.fillStyle = css(needlec);
  g.beginPath(); g.arc(hx, hy, 0.9, 0, 7); g.fill();
}
function drawScope(g, t, fi, inkc) {
  const data = primerData();
  const cx = 758, cy = 140;
  const N = 226, PTS = 400;
  const f0 = ((fi % N) + N) % N;
  const layers = [[f0 - 2, 0.09], [f0 - 1, 0.22], [f0, 1.0]];
  for (const [fraw, mul] of layers) {
    const f = ((fraw % N) + N) % N;
    const base = f * 1600;
    g.globalAlpha = mul;
    g.strokeStyle = css(inkc);
    g.lineCap = "round"; g.lineJoin = "round";
    if (mul < 1) {
      g.lineWidth = 1.2;
      g.beginPath();
      let started = false;
      for (let k = 0; k < PTS; k++) {
        const jx = (hash01(f, k, 1) * 2 - 1) * 0.55;
        const jy = (hash01(f, k, 2) * 2 - 1) * 0.55;
        const x = cx + data[base + 2 * k] * 0.5511811 + jx;
        const y = cy - data[base + 2 * k + 1] * 0.5511811 + jy;
        if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
      }
      g.stroke();
    } else {
      /* glow passes + crisp trace (firmware blur-equivalent) */
      g.lineWidth = 5; g.globalAlpha = 0.07;
      g.beginPath();
      let started = false;
      for (let k = 0; k < PTS; k++) {
        const jx = (hash01(f, k, 1) * 2 - 1) * 0.55;
        const jy = (hash01(f, k, 2) * 2 - 1) * 0.55;
        const x = cx + data[base + 2 * k] * 0.5511811 + jx;
        const y = cy - data[base + 2 * k + 1] * 0.5511811 + jy;
        if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
      }
      g.stroke();
      g.lineWidth = 2.2; g.globalAlpha = 0.16;
      g.stroke();
      g.lineWidth = 1.2; g.globalAlpha = 1;
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}

/* ---------- topbar ---------- */
function drawTopbar(g, t, modeAlpha, modeKind) {
  const th = THEMES[t];
  let sbg = th.sbg, sink = th.sink;
  if (t === 1 && modeKind !== 0) {
    sbg = lerpcol(0x252627, 0x000000, modeAlpha);
    sink = lerpcol(0xc4cbd1, 0x3fa9ff, modeAlpha);
  }
  g.fillStyle = css(sbg); g.fillRect(0, 0, W, 48);
  /* left: input icon + source/rate + EQ */
  const inIcon = tintIcon(t, INPUTS[G.inputIdx].icon);
  if (inIcon) g.drawImage(inIcon, 24, 13);
  let rateStr = "";
  if (modeKind === 1) rateStr = "44.1K";
  else if (modeKind === 2) rateStr = DSD_LABELS[G.dsdIdx];
  else if (G.group === 1 && G.fileName) rateStr = G.fileDsd ? DSD_LABELS[G.dsdIdx] : rateLabel();
  else if (G.group === 1) rateStr = rateLabel();
  else rateStr = "96K";
  const leftTxt = INPUTS[G.inputIdx].name + " " + rateStr + "  EQ:" + EQ_NAMES[G.eqIdx];
  txt(g, leftTxt, 56, 13, FB, sink, 0);
  /* right: wifi + PO G:L + speaker + volume */
  const wifi = tintIcon(t, "wifi_c");
  if (wifi) g.drawImage(wifi, 774, 16);
  txt(g, "PO G:L", 804, 13, FB, sink, 0);
  const volIc = tintIcon(t, "vol");
  if (volIc) g.drawImage(volIc, 868, 15);
  txt(g, String(G.volume), 902, 13, FB, sink, 0);
}
function rateLabel() {
  const r = G.fileRate || G.sampleRate || 48000;
  if (r === 44100) return "44.1K";
  return Math.round(r / 1000) + "K";
}

/* ---------- spectrum dynamic ---------- */
const specFadeT0 = [new Float64Array(NB * ROWS), new Float64Array(NB * ROWS)];
function drawSpectrumDyn(g, t) {
  const th = THEMES[t];
  const bg = th.bg, COL = th.ink;
  const pal = curPal(t);
  const sh_on = themeShOn(t);
  const shadow = sh_on ? blend(bg, 0x000000, 0.75) : bg;
  const col_pitch = Math.max(4, Math.round(G_COLW * SX));
  const col_w = col_pitch - 3;
  const fwActive = G.fwActive;
  const fadeNow = G.nowMs;
  for (let s = 0; s < 2; s++) {
    const xs = s ? G_XR : G_XL;
    const xs_px = Math.round(xs * SX) + 2 + XSHIFT;
    if (!fwActive) {
      for (let i = 0; i < NB; i++) {
        const seg = Math.floor(spec_amp_map(bands[s][i]) * ROWS + 0.0001);
        const sseg = clampf(seg, 0, ROWS);
        for (let k = 0; k < sseg; k++) {
          const cy = G_Y1 - (k + 1) * G_ROWH;
          const px0 = xs_px + i * col_pitch;
          const py0 = Math.round(Math.round(cy) + 0.75);
          const py1 = Math.round(Math.round(cy) + G_ROWH - 1.5);
          const ch = py1 - py0;
          if (col_w > 0 && ch > 0) {
            if (sh_on) {
              if (ch > 1) frect(g, px0 + col_w, py0 + 1, 1, ch - 1, shadow);
              frect(g, px0 + 1, py0 + ch, col_w, 1, shadow);
            }
            frect(g, px0, py0, col_w, ch, pal[k]);
          }
        }
        for (let kf = sseg; kf < ROWS; kf++) {
          const t0 = specFadeT0[s][i * ROWS + kf];
          if (!t0) continue;
          const el = fadeNow - t0;
          if (el >= SPEC_FADE_MS) { specFadeT0[s][i * ROWS + kf] = 0; continue; }
          const a = 1 - el / SPEC_FADE_MS;
          const cy = G_Y1 - (kf + 1) * G_ROWH;
          const px0 = xs_px + i * col_pitch;
          const py0 = Math.round(Math.round(cy) + 0.75);
          const py1 = Math.round(Math.round(cy) + G_ROWH - 1.5);
          const chh = py1 - py0;
          if (col_w > 0 && chh > 0) {
            const fc = blend(bg, pal[kf], a);
            let bt = 2; if (bt > chh / 2) bt = chh / 2; if (bt < 1) bt = 1;
            frect(g, px0, py0, col_w, bt, fc);
            frect(g, px0, py0 + chh - bt, col_w, bt, fc);
            if (chh > 2 * bt) {
              frect(g, px0, py0 + bt, bt, chh - 2 * bt, fc);
              frect(g, px0 + col_w - bt, py0 + bt, bt, chh - 2 * bt, fc);
            }
          }
        }
        /* record fade start times on decrease */
        const prev = specLastSeg[s][i];
        if (sseg < prev) for (let kf = sseg; kf < prev; kf++) specFadeT0[s][i * ROWS + kf] = fadeNow;
        else if (sseg > prev) for (let kf = prev; kf < sseg; kf++) specFadeT0[s][i * ROWS + kf] = 0;
        specLastSeg[s][i] = sseg;
      }
      /* peak polyline */
      for (let i = 0; i < NB; i++) {
        const ly = Math.round(spec_disp_y(peakv[s][i]) * SY);
        const pr = Math.floor((G_Y1 * SY - ly) / (G_ROWH * SY));
        const xa = xs_px + i * col_pitch, xb = xa + col_w + 1;
        const lc = pal[clampf(pr, 0, 8)];
        let py = 0, ya = 0, yb = 0;
        if (i > 0) {
          py = Math.round(spec_disp_y(peakv[s][i - 1]) * SY);
          ya = Math.min(py, ly); yb = Math.max(py, ly);
        }
        if (sh_on) {
          hline(g, xa + 1, xb + 1, ly, shadow); hline(g, xa + 1, xb + 1, ly + 1, shadow); hline(g, xa + 1, xb + 1, ly + 2, shadow);
          frect(g, xa + 1, ly, 3, 3, shadow); frect(g, xb - 1, ly, 3, 3, shadow);
          if (i > 0) { vline(g, xa, ya + 1, yb + 1, shadow); vline(g, xa + 1, ya + 1, yb + 1, shadow); vline(g, xa + 2, ya + 1, yb + 1, shadow); }
        }
        hline(g, xa, xb, ly - 1, lc); hline(g, xa, xb, ly, lc); hline(g, xa, xb, ly + 1, lc);
        frect(g, xa, ly - 1, 3, 3, lc); frect(g, xb - 2, ly - 1, 3, 3, lc);
        if (i > 0) {
          const mid = Math.trunc((ya + yb) / 2);
          const rt = clampf(Math.floor((G_Y1 * SY - ya) / (G_ROWH * SY)), 0, 8);
          const rb = clampf(Math.floor((G_Y1 * SY - yb) / (G_ROWH * SY)), 0, 8);
          const ctop = pal[rt], cbot = pal[rb];
          vline(g, xa - 1, ya, mid, ctop); vline(g, xa, ya, mid, ctop); vline(g, xa + 1, ya, mid, ctop);
          if (mid + 1 <= yb) { vline(g, xa - 1, mid + 1, yb, cbot); vline(g, xa, mid + 1, yb, cbot); vline(g, xa + 1, mid + 1, yb, cbot); }
        }
      }
    } else {
      /* fireworks blocks (grid r 0..8 bottom-up) */
      for (let r = 0; r < 9; r++) for (let i = 0; i < 24; i++) {
        const v = FW.grid[r * 48 + s * 24 + i];
        if (!v) continue;
        const cy = G_Y1 - (r + 1) * G_ROWH;
        const px0 = xs_px + i * col_pitch;
        const py0 = Math.round(Math.round(cy) + 0.75);
        const py1 = Math.round(Math.round(cy) + G_ROWH - 1.5);
        const ch = py1 - py0;
        if (sh_on) {
          if (ch > 1) frect(g, px0 + col_w, py0 + 1, 1, ch - 1, shadow);
          frect(g, px0 + 1, py0 + ch, col_w, 1, shadow);
        }
        frect(g, px0, py0, col_w, ch, v);
      }
    }
    /* freq labels */
    for (let k = 0; k < 7; k++) {
      const cpx = Math.round((xs + G_FREQ_COLS[k] * G_COLW + G_COLW * 0.5) * SX) + XSHIFT;
      txt(g, G_FREQ_LAB[k], cpx, 221, FS, COL, 1);
    }
  }
  /* L/R strips */
  const sy0 = Math.round(G_Y0), sy1 = Math.round(G_Y1);
  const swpx = Math.round(G_SW * SX);
  for (let s = 0; s < 2; s++) {
    const sx = s ? G_SR : G_SL;
    const sx0 = Math.round(sx * SX) + XSHIFT - 1;
    const lv = vuLevel[s];
    const fr = clampf((lv + 57) / 54, 0, 1);
    if (fr > 0) {
      const yhf = G_Y0 + (1 - fr) * (G_Y1 - G_Y0);
      const ytp = Math.max(sy0, Math.round(yhf * SY));
      if (sh_on) {
        frect(g, sx0 + swpx, ytp, 2, sy1 - ytp + 1, shadow);
        frect(g, sx0, sy1 + 1, swpx, 2, shadow);
        frect(g, sx0 + swpx, sy1 + 1, 2, 2, shadow);
      }
      if (lv > -5) frect(g, sx0, ytp, swpx, sy1 - ytp + 1, 0xe72129);
      else for (let yy = ytp; yy <= sy1; yy++) hline(g, sx0, sx0 + swpx - 1, yy, grad_col_y(yy / SY));
      const ly = Math.round(yhf * SY);
      hline(g, sx0, sx0 + swpx - 1, ly, 0xe72129); hline(g, sx0, sx0 + swpx - 1, ly + 1, 0xe72129);
    }
  }
  if (sh_on) {
    txtShadow(g, "L", Math.round(41 * SX) + XSHIFT, 216, FM, 0x22c55e, 1, shadow);
    txtShadow(g, "R", Math.round(512 * SX) + XSHIFT, 216, FM, 0x22c55e, 1, shadow);
  } else {
    txt(g, "L", Math.round(41 * SX) + XSHIFT, 216, FM, 0x22c55e, 1);
    txt(g, "R", Math.round(512 * SX) + XSHIFT, 216, FM, 0x22c55e, 1);
  }
  /* PK column */
  {
    const pk = Math.max(pkLevel[0], pkLevel[1]);
    const cx = Math.round((G_XR + G_HALF + 28.5) * SX) + XSHIFT;
    const colx = Math.round((G_XR + G_HALF + 19.5) * SX) + XSHIFT;
    const cw = Math.round(18 * SX);
    const pf = (pkFrac[0] < 0 || pkFrac[1] < 0) ? pkFracTop(pk) : Math.min(pkFrac[0], pkFrac[1]);
    let py = Math.round((G_Y0 + pf * (G_Y1 - G_Y0)) * SY);
    if (py < sy0) py = sy0; if (py > sy1) py = sy1;
    const solid = pf <= pkFracTop(-0.1);
    if (sh_on) {
      frect(g, colx + cw, py, 2, sy1 - py + 1, shadow);
      frect(g, colx, sy1 + 1, cw, 2, shadow);
      frect(g, colx + cw, sy1 + 1, 2, 2, shadow);
    }
    if (solid) frect(g, colx, py, cw, sy1 - py + 1, 0xe72129);
    else for (let yy = py; yy <= sy1; yy++) hline(g, colx, colx + cw - 1, yy, grad_col_y(yy / SY));
    const y0db = Math.round(pkToY(0) * SY);
    hline(g, colx, colx + cw - 1, y0db, 0xe72129);
    const xa = cx - Math.round(16 * SX), xb = cx + Math.round(16 * SX);
    hline(g, xa, xb, py - 1, 0xe72129); hline(g, xa, xb, py, 0xe72129);
    if (sh_on) txtShadow(g, "PK", W - 56, 216, FM, 0x22c55e, 0, shadow);
    else txt(g, "PK", W - 56, 216, FM, 0x22c55e, 0);
    let mb;
    const apk = Math.abs(pk);
    let shown;
    if (pk > -3) { mb = apk.toFixed(1); shown = parseFloat(mb); }
    else { const iv = Math.floor(apk + 0.5); mb = String(iv); shown = iv; }
    const sg = (pk < 0 && shown > 0) ? "-" : "+";
    const pkc = solid ? 0xe72129 : grad_col_y(py / SY);
    g.save();
    g.translate(W - 32, 216);
    g.rotate(Math.PI / 2);
    txt(g, sg + mb, 0, 0, FM, pkc, 0);
    g.restore();
  }
  /* dB labels */
  for (let k = 0; k < 4; k++) {
    const gy = Math.round(dbToY(G_DB_TICKS[k]) * SY);
    txt(g, String(G_DB_TICKS[k]), Math.round(503 * SX) + XSHIFT - 1, gy - 8, FS, COL, 2);
    txt(g, String(G_DB_TICKS[k]), Math.round(29 * SX) + XSHIFT, gy - 8, FS, COL, 2);
  }
}
const specLastSeg = [new Int32Array(NB), new Int32Array(NB)];

/* ---------- dot-matrix bars (tape/vinyl) ---------- */
const mv = { l: 0, r: 0, pk: 0, ready: false };
function mvStep(cur, tgt, dt, rel, tau) {
  if (tgt >= cur) { const k = 1 - Math.exp(-dt / tau); cur += (tgt - cur) * k; if (tgt - cur < 0.0005) cur = tgt; }
  else { cur -= rel * dt; if (cur < tgt) cur = tgt; }
  return clampf(cur, 0, 1);
}
function modeBarsTick(dt) {
  const pkv = Math.max(pkLevel[0], pkLevel[1]);
  const tl = clampf((vuLevel[0] + 57) / 54, 0, 1);
  const tr = clampf((vuLevel[1] + 57) / 54, 0, 1);
  const tp = clampf(1 - pkFracTop(pkv), 0, 1);
  if (!mv.ready) { mv.ready = true; mv.l = tl; mv.r = tr; mv.pk = tp; return; }
  mv.l = mvStep(mv.l, tl, dt, 0.65, 0.045);
  mv.r = mvStep(mv.r, tr, dt, 0.65, 0.045);
  mv.pk = mvStep(mv.pk, tp, dt, 0.40, 0.045);
}
function dotMatrix(g, t, x0, y0, y1, w, frac, hasHL, hlY, hlCol) {
  const th = THEMES[t];
  const bg = th.bg, inkc = themeLine(t);
  const rows = 27, cols = 3, dw = 4, dh = 4;
  const gapx = Math.round((w - cols * dw) / (cols - 1));
  const avail = y1 - y0 + 1;
  let gapy = Math.round((avail - rows * dh) / (rows - 1)); if (gapy < 0) gapy = 0;
  const pitch = dh + gapy;
  const total = rows * dh + (rows - 1) * gapy;
  const ystart = y0 + Math.round((avail - total) / 2);
  if (!(frac === frac) || frac < 0) frac = 0; if (frac > 1) frac = 1;
  const nf = frac * rows;
  const nfull = Math.floor(nf), rem = nf - nfull;
  const offc = blend(bg, inkc, 0.16);
  for (let r = 0; r < rows; r++) {
    const y = ystart + (rows - 1 - r) * pitch;
    const yc = y + dh * 0.5;
    let col;
    if (hasHL && Math.abs(yc - hlY) < pitch * 0.5) col = hlCol;
    else if (r < nfull) col = grad_col_y(yc);
    else if (r === nfull && rem > 0.001) col = blend(offc, grad_col_y(yc), rem);
    else col = offc;
    g.fillStyle = css(col);
    for (let c = 0; c < cols; c++) g.fillRect(x0 + c * (dw + gapx), y, dw, dh);
  }
}

/* ---------- tape screen ---------- */
function drawTapeScreen(g, t, m) {
  const th = THEMES[t];
  const bg = th.bg;
  const COL = themeLine(t);
  const ledOn = COL, ledOff = blend(bg, COL, 0.13);
  const f = clampf(m.alpha, 0, 1);
  g.fillStyle = css(bg); g.fillRect(0, 48, W, H - 48);
  g.save();
  g.translate(XSHIFT, 0);
  drawTapeDyn(g, t, m.ang, f);
  /* right zone */
  seg7(g, 560, 68, 18, 28, 3, "4", ledOn, ledOff);
  seg7(g, 584, 68, 18, 28, 3, "4", ledOn, ledOff);
  frect(g, 608, 89, 5, 5, ledOn);
  seg7(g, 617, 68, 18, 28, 3, "1", ledOn, ledOff);
  txt(g, "kHz", 640, 82, FS2, COL, 0);
  {
    const frac = m.timer - Math.floor(m.timer);
    const blink = (m.phase === 1 || m.phase === 2 || m.phase === 4) && frac < 0.5;
    const tc = blink ? ledOn : ledOff;
    for (let yy = 74; yy <= 96; yy++) {
      const d = 1 - Math.abs(yy - 85) / 11;
      const dx = Math.round(d * 20);
      if (dx > 0) hline(g, 880, 880 + dx, yy, tc);
    }
    txt(g, "PLAY", 908, 78, FS2, COL, 0);
  }
  {
    const tt = Math.floor(m.timer);
    const hh = Math.floor(tt / 3600) % 100, mm = Math.floor(tt / 60) % 60, ss = tt % 60;
    const ts = String(hh).padStart(2, "0") + String(mm).padStart(2, "0") + String(ss).padStart(2, "0");
    const dw = 28, dh = 50, th2 = 5, gap = 5, colonW = 10;
    const tot = 3 * (2 * dw + gap) + 2 * colonW;
    let x = 758 - Math.round(tot / 2), y = 104;
    for (let k = 0; k < 6; k++) {
      seg7(g, x, y, dw, dh, th2, ts[k], ledOn, ledOff);
      x += dw + gap;
      if (k === 1 || k === 3) {
        frect(g, x - 1, Math.round(y + dh * 0.28), 5, 5, ledOn);
        frect(g, x - 1, Math.round(y + dh * 0.62), 5, 5, ledOn);
        x += colonW;
      }
    }
  }
  {
    let vv = clampf(G.volume, 0, 99);
    txt(g, "VOL", 640, 193, FS2, COL, 0);
    seg7(g, 690, 184, 15, 26, 3, String(vv).padStart(2, "0")[0], ledOn, ledOff);
    seg7(g, 712, 184, 15, 26, 3, String(vv).padStart(2, "0")[1], ledOn, ledOff);
    frect(g, 640, 170, 110, 2, ledOff);
  }
  /* coordinates */
  for (let k = 0; k < 2; k++) {
    const xs = k ? G_XR : G_XL;
    for (let j = 0; j < 7; j++) {
      const cpx = Math.round((xs + G_FREQ_COLS[j] * G_COLW + G_COLW * 0.5) * SX);
      txt(g, G_FREQ_LAB[j], cpx, 221, FS, COL, 1);
    }
  }
  for (let k = 0; k < 4; k++) {
    const gy = Math.round(dbToY(G_DB_TICKS[k]) * SY);
    txt(g, String(G_DB_TICKS[k]), Math.round(503 * SX) - 1, gy - 8, FS, COL, 2);
    txt(g, String(G_DB_TICKS[k]), Math.round(29 * SX), gy - 8, FS, COL, 2);
  }
  /* dot bars */
  const hlY = Math.round(pkToY(0) * SY);
  const hlCol = blend(bg, 0xe72129, 0.45);
  dotMatrix(g, t, 35, 58, 220, 18, mv.l, 0, 0, 0);
  dotMatrix(g, t, 504, 58, 220, 18, mv.r, 0, 0, 0);
  dotMatrix(g, t, 974, 58, 220, 18, mv.pk, 1, hlY, hlCol);
  txt(g, "L", Math.round(41 * SX), 216, FM, 0x22c55e, 1);
  txt(g, "R", Math.round(512 * SX), 216, FM, 0x22c55e, 1);
  txt(g, "PK", Math.round((G_XR + G_HALF + 28.5) * SX), 216, FM, 0x22c55e, 1);
  g.restore();
  /* fade wash */
  if (f < 0.999) {
    g.globalAlpha = 1 - f;
    g.fillStyle = css(bg);
    g.fillRect(0, 48, W, H - 48);
    g.globalAlpha = 1;
  }
}

/* ---------- vinyl screen ---------- */
function drawVinylScreen(g, t, m) {
  const th = THEMES[t];
  const bg = th.bg;
  const COL = themeLine(t);
  const f = clampf(m.alpha, 0, 1);
  g.fillStyle = css(bg); g.fillRect(0, 48, W, H - 48);
  g.save();
  g.translate(XSHIFT, 0);
  drawVinylDyn(g, t, m.ang);
  /* right zone */
  const fi = Math.floor(m.timer * 30) % 226;
  const trc = t === 1 ? ACCENT : COL;
  g.drawImage(staticVinylRZ[t], RZ_X, RZ_Y);
  drawScope(g, t, fi, trc);
  drawDial(g, t, 604, 194, COL, trc, bg, false, G.dsdIdx, G.volume);
  drawDial(g, t, 912, 194, COL, trc, bg, true, G.dsdIdx, G.volume);
  /* dot tracks (empty on vinyl) */
  const hlY = Math.round(pkToY(0) * SY);
  const hlCol = blend(bg, 0xe72129, 0.45);
  dotMatrix(g, t, 35, 58, 220, 18, 0, 0, 0, 0);
  dotMatrix(g, t, 504, 58, 220, 18, 0, 0, 0, 0);
  dotMatrix(g, t, 974, 58, 220, 18, 0, 1, hlY, hlCol);
  g.restore();
  if (f < 0.999) {
    g.globalAlpha = 1 - f;
    g.fillStyle = css(bg);
    g.fillRect(0, 48, W, H - 48);
    g.globalAlpha = 1;
  }
}

/* ---------- notifications & popups ---------- */
const NOTIFY_GLYPHS = {
  usb(g, x, y, s, col) {
    g.strokeStyle = css(col); g.lineWidth = s * 0.11; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.34); g.lineTo(x + s * 0.3, y - s * 0.34);
    g.moveTo(x - s * 0.1, y - s * 0.34); g.lineTo(x - s * 0.1, y + s * 0.1);
    g.moveTo(x + s * 0.1, y - s * 0.34); g.lineTo(x + s * 0.1, y + s * 0.1);
    g.moveTo(x, y + s * 0.1); g.lineTo(x, y + s * 0.34); g.stroke();
    g.beginPath(); g.arc(x - s * 0.3, y - s * 0.34, s * 0.09, 0, 7); g.fillStyle = css(col); g.fill();
    g.beginPath(); g.arc(x + s * 0.3, y - s * 0.34, s * 0.09, 0, 7); g.fill();
  },
  vol(g, x, y, s, col) {
    g.fillStyle = css(col);
    g.beginPath(); g.moveTo(x - s * 0.36, y - s * 0.16); g.lineTo(x - s * 0.2, y - s * 0.16);
    g.lineTo(x - s * 0.02, y - s * 0.32); g.lineTo(x - s * 0.02, y + s * 0.32); g.lineTo(x - s * 0.2, y + s * 0.16);
    g.lineTo(x - s * 0.36, y + s * 0.16); g.closePath(); g.fill();
    g.strokeStyle = css(col); g.lineWidth = s * 0.09; g.lineCap = "round";
    g.beginPath(); g.arc(x - s * 0.02, y, s * 0.26, -0.9, 0.9); g.stroke();
    g.beginPath(); g.arc(x - s * 0.02, y, s * 0.44, -0.9, 0.9); g.stroke();
  },
  bt(g, x, y, s, col) {
    g.strokeStyle = css(col); g.lineWidth = s * 0.12; g.lineCap = "round";
    g.beginPath();
    g.moveTo(x - s * 0.2, y - s * 0.3); g.lineTo(x - s * 0.42, y - s * 0.05); g.lineTo(x - s * 0.42, y + s * 0.05); g.lineTo(x - s * 0.2, y + s * 0.3);
    g.moveTo(x + s * 0.2, y - s * 0.3); g.lineTo(x + s * 0.42, y - s * 0.05); g.lineTo(x + s * 0.42, y + s * 0.05); g.lineTo(x + s * 0.2, y + s * 0.3);
    g.stroke();
    g.fillStyle = css(col);
    g.beginPath(); g.arc(x, y, s * 0.1, 0, 7); g.fill();
  },
  in(g, x, y, s, col) {
    g.strokeStyle = css(col); g.lineWidth = s * 0.11; g.lineCap = "round";
    rrPath(g, x - s * 0.32, y - s * 0.26, s * 0.64, s * 0.52, s * 0.08);
    g.stroke();
    g.beginPath(); g.moveTo(x - s * 0.14, y); g.lineTo(x + s * 0.14, y);
    g.moveTo(x + s * 0.02, y - s * 0.1); g.lineTo(x + s * 0.14, y); g.lineTo(x + s * 0.02, y + s * 0.1); g.stroke();
  },
  dsd(g, x, y, s, col) {
    g.strokeStyle = css(col); g.lineWidth = s * 0.1;
    g.beginPath(); g.arc(x, y, s * 0.3, 0, 7); g.stroke();
    g.beginPath(); g.arc(x, y, s * 0.09, 0, 7); g.fillStyle = css(col); g.fill();
  },
  fw(g, x, y, s, col) {
    g.strokeStyle = css(col); g.lineWidth = s * 0.09;
    rrPath(g, x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6, s * 0.08); g.stroke();
    for (let i = 0; i < 4; i++) {
      const px2 = x - s * 0.3 + (i + 0.5) * s * 0.15;
      g.beginPath(); g.moveTo(px2, y - s * 0.3); g.lineTo(px2, y + s * 0.3); g.stroke();
    }
  }
};
function drawCard(g, t, cx, cy, w, h, title, sub, glyph, a) {
  const th = THEMES[t];
  const cardBg = blend(th.bg, 0x101019, th.dark ? 0.62 : 0.80);
  const border = blend(th.bg, themeLine(t), 0.55);
  const accent = t === 1 ? ACCENT : themeLine(t);
  g.save();
  g.globalAlpha = a;
  const y = cy - h / 2 - 10 * (1 - a);
  g.fillStyle = css(cardBg);
  rrPath(g, cx - w / 2, y, w, h, 12); g.fill();
  strokeRr(g, cx - w / 2, y, w, h, 12, 1.6, border, 0.9);
  /* glyph in accent circle */
  g.fillStyle = css(blend(cardBg, accent, 0.16));
  g.beginPath(); g.arc(cx - w / 2 + 30, y + h / 2, 17, 0, 7); g.fill();
  strokeRr(g, cx - w / 2 + 13, y + h / 2 - 17, 34, 34, 17, 1.2, accent, 0.85);
  if (glyph) NOTIFY_GLYPHS[glyph](g, cx - w / 2 + 30, y + h / 2, 20, accent);
  txt(g, title, cx - w / 2 + 52, y + 11, FB, 0xf4f4f6, 0);
  txt(g, sub, cx - w / 2 + 52, y + 34, FS2, 0xb9b9c4, 0);
  g.restore();
}
function drawPopup(g, t) {
  const a = Notify.alpha();
  if (a <= 0 || !Notify.popup) return;
  const p = Notify.popup;
  drawCard(g, t, W / 2, 84, 300, 54, p.title, p.sub, p.icon, a);
}
function drawNotify(g, t) {
  if (!Notify.active) return;
  const th = THEMES[t];
  const el = G.nowMs - Notify.t0;
  const cyc = NOTIFY_CYCLE_MS + NOTIFY_GAP_MS;
  const ph = (G.nowMs - Notify.t0) % cyc;
  let a = 1;
  if (ph < 150) a = ph / 150;
  else if (ph > NOTIFY_CYCLE_MS - 220) a = (NOTIFY_CYCLE_MS - ph) / 220;
  const item = NOTIFY_QUEUE[Notify.idx % NOTIFY_QUEUE.length];
  drawCard(g, t, W / 2, 84, 420, 66, item.title, item.sub, item.icon, clampf(a, 0, 1));
}

/* ---------- master render per device ---------- */
function ensureStatics(t) {
  if (!staticSpec[t]) buildStaticSpec(t);
  if (!staticTape[t]) buildStaticTape(t);
  if (!staticVinylDisc[t]) buildStaticVinyl(t);
  if (!staticVinylRZ[t]) buildStaticVinylRZ(t);
}
function renderDevice(dev) {
  const t = dev.t, m = dev.m, g = dev.ctx;
  if (!g) return;
  ensureStatics(t);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.drawImage(staticSpec[t], 0, 0);
  if (m.kind === 0) {
    drawSpectrumDyn(g, t);
    if (m.phase === 4 || m.phase === 5) {
      g.globalAlpha = 1 - clampf(m.alpha, 0, 1);
      g.fillStyle = css(THEMES[t].bg);
      g.fillRect(0, 48, W, H - 48);
      g.globalAlpha = 1;
    }
  } else if (m.kind === 1) {
    drawTapeScreen(g, t, m);
  } else {
    drawVinylScreen(g, t, m);
  }
  drawTopbar(g, t, m.kind !== 0 ? m.alpha : 0, m.kind);
  drawNotify(g, t);
  drawPopup(g, t);
}
