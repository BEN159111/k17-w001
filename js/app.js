/* ============================================================================
 * W001 · app wiring: panels, knobs, control groups, main loop
 * ========================================================================== */
"use strict";

const MODE_NAMES = ["频谱", "磁带", "黑胶"];

function knobAngles(role) {
  switch (role) {
    case "vol": return () => -135 + 270 * (G.volume / 100);
    case "input": return () => -100 + 200 * (G.inputIdx / (INPUTS.length - 1));
    case "menu": {
      return function () {
        const dev = Devices[this._t];
        const f = dev ? dev.force : -1;
        return f < 0 ? -20 : f * 120 - 45;
      };
    }
    case "eq": return () => -110 + 220 * (G.eqIdx / (EQ_NAMES.length - 1));
    case "dsd": return () => -110 + 220 * (G.dsdIdx / 3);
  }
  return () => 0;
}

function buildDevice(t) {
  const art = document.createElement("article");
  art.className = "device";
  art.dataset.t = t;
  const caseDiv = document.createElement("div");
  caseDiv.className = "k17 " + G.bodyColor;
  caseDiv.innerHTML = '<div class="bevel"></div>';
  /* screen column */
  const sc = document.createElement("div");
  sc.className = "screen-col";
  const bezel = document.createElement("div");
  bezel.className = "screen-bezel";
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  bezel.appendChild(canvas);
  bezel.insertAdjacentHTML("beforeend", '<div class="glass"></div>');
  sc.appendChild(bezel);
  sc.insertAdjacentHTML("beforeend", '<div class="brand-line"><span class="brand">FiiO K17</span><span class="pwr"></span></div>');
  caseDiv.appendChild(sc);
  /* control column */
  const cc = document.createElement("div");
  cc.className = "ctl-col";
  const knob = (role, size, label, opts) => {
    const k = document.createElement("div");
    k.className = "knob knob-" + size;
    k.dataset.role = role;
    const cap = document.createElement("div");
    cap.className = "knob-cap" + (opts && opts.gold ? " gold gold-ring" : "");
    const rot = document.createElement("div");
    rot.className = "rot";
    rot.innerHTML = '<div class="tick"></div>';
    cap.appendChild(rot);
    k.appendChild(cap);
    if (label) {
      const lb = document.createElement("label");
      lb.textContent = label;
      k.appendChild(lb);
    }
    return k;
  };
  const rowTop = document.createElement("div");
  rowTop.className = "knob-row";
  rowTop.appendChild(knob("menu", "l", "MENU"));
  rowTop.appendChild(knob("vol", "l", "VOLUME", { gold: true }));
  cc.appendChild(rowTop);
  const rowLow = document.createElement("div");
  rowLow.className = "knob-row lower";
  rowLow.appendChild(knob("input", "m", "INPUT"));
  rowLow.appendChild(knob("eq", "s", "EQ"));
  rowLow.appendChild(knob("dsd", "s", "DSD"));
  cc.appendChild(rowLow);
  cc.insertAdjacentHTML("beforeend", '<div class="ports"><div class="usb-c"></div><span class="plabel">USB-C</span></div>');
  cc.insertAdjacentHTML("beforeend", '<div class="jacks">' +
    '<div class="jack xlr"><span class="pin p1"></span><span class="pin p2"></span><span class="pin p3"></span><span class="pin p4"></span><span class="notch"></span></div><span class="jlabel">XLR-4</span>' +
    '<div class="jack qtr"></div><span class="jlabel">6.35</span>' +
    '<div class="jack bal"></div><span class="jlabel">4.4</span></div>');
  caseDiv.appendChild(cc);
  art.appendChild(caseDiv);
  const cap = document.createElement("div");
  cap.className = "cap";
  cap.innerHTML = '<b>主题 ' + t + ' · ' + THEMES[t].name + '</b><span class="chip mode" data-chip="mode">频谱</span><span class="chip" data-chip="src">' + INPUTS[G.inputIdx].name + '</span><span class="chip" data-chip="vol">VOL ' + G.volume + '</span>';
  art.appendChild(cap);
  document.getElementById("devices").appendChild(art);
  const dev = makeDevice(t, -1);
  dev.canvas = canvas;
  dev.ctx = canvas.getContext("2d");
  dev.el = art;
  /* knob behaviours */
  const bindKnob = (k, role) => {
    k._t = t;
    const rot = k.querySelector(".rot");
    const angle = knobAngles(role);
    const refresh = () => { rot.style.transform = "rotate(" + angle.call(k) + "deg)"; };
    refresh();
    let dragging = false, lastY = 0;
    k.addEventListener("pointerdown", (e) => {
      dragging = true; lastY = e.clientY;
      k.setPointerCapture(e.pointerId);
    });
    k.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dy = e.clientY - lastY; lastY = e.clientY;
      applyRole(role, -dy * 0.35, dev, false);
    });
    k.addEventListener("pointerup", () => { dragging = false; });
    k.addEventListener("pointercancel", () => { dragging = false; });
    k.addEventListener("wheel", (e) => {
      e.preventDefault();
      applyRole(role, -e.deltaY * 0.12, dev, false);
    }, { passive: false });
    k.addEventListener("click", () => applyRole(role, 0, dev, true));
    k._refresh = refresh;
    return k;
  };
  dev.knobs = {};
  for (const k of cc.querySelectorAll(".knob")) {
    dev.knobs[k.dataset.role] = bindKnob(k, k.dataset.role);
  }
  Devices.push(dev);
  return dev;
}
function applyRole(role, delta, dev, viaClick) {
  switch (role) {
    case "vol": {
      const nv = clampf(Math.round(G.volume + delta), 0, 100);
      if (nv !== G.volume) {
        G.volume = nv;
        AudioEng.setVolume(nv);
        Notify.show("vol", "音量", String(nv), "vol");
      } else if (viaClick) Notify.show("vol", "音量", String(G.volume), "vol");
      break;
    }
    case "input": {
      if (viaClick || Math.abs(delta) < 0.5) G.inputIdx = (G.inputIdx + 1) % INPUTS.length;
      else G.inputIdx = (G.inputIdx + (delta > 0 ? 1 : -1) + INPUTS.length) % INPUTS.length;
      Notify.show("in", "输入源已切换", INPUTS[G.inputIdx].name, "in");
      break;
    }
    case "menu": {
      if (viaClick && dev) {
        dev.force = dev.force >= 2 ? -1 : dev.force + 1;
        const name = dev.force < 0 ? "跟随音频/演示" : MODE_NAMES[dev.force];
        Notify.show("menu", "界面", name, "dsd");
      } else if (!viaClick) {
        G.eqIdx = (G.eqIdx + (delta > 0 ? 1 : -1) + EQ_NAMES.length) % EQ_NAMES.length;
        Notify.show("eq", "均衡器", "EQ · " + EQ_NAMES[G.eqIdx], "fw");
      }
      break;
    }
    case "eq": {
      G.eqIdx = (G.eqIdx + (delta > 0 ? 1 : -1) + EQ_NAMES.length) % EQ_NAMES.length;
      Notify.show("eq", "均衡器", "EQ · " + EQ_NAMES[G.eqIdx], "fw");
      break;
    }
    case "dsd": {
      G.dsdIdx = (G.dsdIdx + (delta > 0 ? 1 : -1) + 4) % 4;
      Notify.show("dsd", "DSD 采样率", DSD_LABELS[G.dsdIdx] + " · " + DSD_RATES[G.dsdIdx] + " MHz", "dsd");
      break;
    }
  }
  refreshKnobVisuals();
  refreshChips();
}
function refreshKnobVisuals() {
  for (const dev of Devices) {
    for (const role in dev.knobs) dev.knobs[role]._refresh();
  }
}
function refreshChips() {
  for (const dev of Devices) {
    const caps = dev.el.querySelectorAll("[data-chip]");
    for (const c of caps) {
      const k = c.dataset.chip;
      if (k === "mode") {
        const f = dev.force;
        c.textContent = (G.group === 2 && G.demoMode === "fireworks") ? "烟花" :
          (G.group === 2 && G.demoMode === "notify") ? "通知" :
          (f >= 0 ? MODE_NAMES[f] : (dev.m.kind === 0 ? "频谱" : dev.m.kind === 1 ? "磁带" : "黑胶"));
      } else if (k === "src") c.textContent = INPUTS[G.inputIdx].name;
      else if (k === "vol") c.textContent = "VOL " + G.volume;
    }
  }
}

/* ---------------- control groups ---------------- */
let group2SubsEnabled = true;
function setGroup(grp) {
  G.group = grp;
  const toneBtns = document.querySelectorAll("#tone-btns button, #tone-btns .btn");
  const demoBtns = document.querySelectorAll("#grp-demo button");
  for (const b of toneBtns) b.classList.toggle("disabled", grp !== 1);
  for (const b of demoBtns) b.classList.toggle("disabled", grp !== 2);
  const subs = document.querySelectorAll("#cycle-subs button");
  for (const b of subs) b.classList.toggle("disabled", grp !== 2 || G.demoMode !== "cycle");
  if (grp === 1) {
    /* audio becomes the driver */
    if (!AudioEng.ctx) AudioEng.ensure();
    G.fwForced = false;
  } else {
    G.fwForced = G.demoMode === "fireworks";
  }
  updateSrcNow();
}
function updateSrcNow() {
  const el = document.getElementById("src-now");
  if (G.group === 1) {
    if (G.fileName) el.textContent = "当前：" + G.fileName + (G.fileDsd ? "（DSD → 黑胶界面，示波为合成演示数据）" : G.fileIs441 ? "（44.1 kHz → 磁带界面）" : "（PCM → 频谱界面）");
    else if (G.toneKind) el.textContent = "当前：" + TONE_LABELS[G.toneKind];
    else el.textContent = "当前：未选择";
  } else {
    el.textContent = "当前：演示模式（音频引擎静默）";
  }
}
const TONE_LABELS = {
  "1k": "1 kHz 正弦", "100": "100 Hz 正弦", "10k": "10 kHz 正弦",
  "white": "白噪声", "pink": "粉红噪声", "sweep": "20Hz→20kHz 扫频",
  "music": "合成音乐样段", "silence": "静音（30 秒后进入烟花）"
};
function wireControls() {
  for (const b of document.querySelectorAll("[data-tone]")) {
    b.addEventListener("click", () => {
      setGroup(1);
      G.toneKind = b.dataset.tone;
      G.fileName = null; G.fileDsd = false; G.fileIs441 = false; G.fileRate = 0;
      AudioEng.playTone(G.toneKind);
      for (const o of document.querySelectorAll("[data-tone]")) o.classList.toggle("on", o === b);
      updateSrcNow();
    });
  }
  const fin = document.getElementById("file-in");
  fin.addEventListener("change", async () => {
    if (!fin.files || !fin.files.length) return;
    const f = fin.files[0];
    setGroup(1);
    for (const o of document.querySelectorAll("[data-tone]")) o.classList.remove("on");
    try {
      await AudioEng.loadFile(f);
      G.toneKind = null;
    } catch (e) {
      G.fileName = f.name; G.fileDsd = /\.(dsf|dff)$/i.test(f.name) || /dsd/i.test(f.name);
      G.fileIs441 = false; G.fileRate = 0; G.toneKind = null;
    }
    updateSrcNow();
  });
  for (const b of document.querySelectorAll("[data-demo]")) {
    b.addEventListener("click", () => {
      setGroup(2);
      G.demoMode = b.dataset.demo;
      for (const o of document.querySelectorAll("[data-demo]")) o.classList.toggle("on", o === b);
      const subs = document.querySelectorAll("#cycle-subs button");
      for (const s2 of subs) s2.classList.toggle("disabled", G.demoMode !== "cycle");
      refreshChips();
    });
  }
  for (const b of document.querySelectorAll("[data-sub]")) {
    b.addEventListener("click", () => {
      G.cycleSub = b.dataset.sub;
      for (const o of document.querySelectorAll("[data-sub]")) o.classList.toggle("on", o === b);
      /* restart all auto machines on lock change */
      for (const dev of Devices) {
        if (dev.force < 0) {
          dev.m.phase = 2;
          dev.m.alpha = 1;
          dev.m.dwell = 0;
        }
      }
    });
  }
  for (const b of document.querySelectorAll("[data-body]")) {
    b.addEventListener("click", () => {
      G.bodyColor = b.dataset.body;
      for (const o of document.querySelectorAll("[data-body]")) o.classList.toggle("on", o === b);
      for (const el of document.querySelectorAll(".k17")) {
        el.classList.toggle("silver", G.bodyColor === "silver");
        el.classList.toggle("black", G.bodyColor === "black");
      }
    });
  }
  const zoom = document.getElementById("zoom");
  zoom.addEventListener("input", () => {
    document.getElementById("zoom-val").textContent = zoom.value + "%";
    document.getElementById("devices").style.zoom = (zoom.value / 100);
  });
  document.getElementById("devices").style.zoom = zoom.value / 100;
}

/* ---------------- main loop (40 ms = 25 fps, firmware tick) ---------------- */
let readyFlag = null;
let firstFrameDone = false;
function tick() {
  G.nowMs += 40; G.now += 0.04;
  const dt = 0.04;
  /* data */
  if (G.group === 1) {
    if (AudioEng.ctx && AudioEng.src) AudioEng.sample();
    else feedSilence();
  } else {
    Synth.tick(dt, G.now);
    G.lastDataMs = G.nowMs;
  }
  /* mode bars smoothing */
  modeBarsTick(dt);
  /* fireworks trigger logic (30 s of no audio -> fireworks) */
  if (G.group === 2 && G.demoMode === "fireworks") {
    if (!G.fwActive) { G.fwActive = true; FW.reset(G.nowMs); }
  } else if (G.group === 2) {
    G.fwActive = false;
  } else {
    const live = (G.nowMs - audioLiveMs) < 1000 && audioLiveMs > 0;
    if (live) G.fwActive = false;
    else if (G.lastDataMs > 0 && (G.nowMs - G.lastDataMs) >= 30000 && !G.fwActive) {
      G.fwActive = true; FW.reset(G.nowMs);
    }
  }
  if (G.fwActive) FW.update(G.nowMs);
  /* machines */
  for (const dev of Devices) machineStep(dev.m, dev.force, dt);
  Notify.tick(G.nowMs);
  /* render */
  for (const dev of Devices) renderDevice(dev);
  if (!firstFrameDone) {
    firstFrameDone = true;
    if (readyFlag) {
      const iconsOk = Object.keys(K17_ICONS).every(n => { const im = iconImg(n); return im && im.complete && im.naturalWidth > 0; });
      if (iconsOk) readyFlag.dataset.ready = "1";
    }
  } else if (readyFlag && readyFlag.dataset.ready !== "1") {
    const iconsOk = Object.keys(K17_ICONS).every(n => { const im = iconImg(n); return im && im.complete && im.naturalWidth > 0; });
    if (iconsOk) readyFlag.dataset.ready = "1";
  }
  refreshChipsSlow();
}
let lastChipsMs = 0;
function refreshChipsSlow() {
  if (G.nowMs - lastChipsMs < 500) return;
  lastChipsMs = G.nowMs;
  refreshChips();
}

/* ---------------- boot ---------------- */
function boot() {
  readyFlag = document.createElement("div");
  readyFlag.id = "ready-flag";
  readyFlag.style.display = "none";
  document.body.appendChild(readyFlag);
  for (let t = 0; t < 7; t++) buildDevice(t);
  wireControls();
  /* URL query overrides for scripted screenshots: ?demo=&sub=&body=&vol=&input=&eq=&dsd= */
  (function applyQuery() {
    const q = new URLSearchParams(location.search);
    if (q.get("body")) G.bodyColor = q.get("body");
    if (q.get("vol")) { G.volume = clampf(parseInt(q.get("vol"), 10) || 0, 0, 100); AudioEng.setVolume(G.volume); }
    if (q.get("input")) G.inputIdx = clampf(parseInt(q.get("input"), 10) || 0, 0, INPUTS.length - 1);
    if (q.get("eq")) G.eqIdx = clampf(parseInt(q.get("eq"), 10) || 0, 0, EQ_NAMES.length - 1);
    if (q.get("dsd")) G.dsdIdx = clampf(parseInt(q.get("dsd"), 10) || 0, 0, 3);
    if (q.get("demo")) {
      G.demoMode = q.get("demo");
      for (const b of document.querySelectorAll("[data-demo]")) b.classList.toggle("on", b.dataset.demo === G.demoMode);
    }
    if (q.get("sub")) {
      G.cycleSub = q.get("sub");
      for (const b of document.querySelectorAll("[data-sub]")) b.classList.toggle("on", b.dataset.sub === G.cycleSub);
    }
    if (q.get("popup") === "vol") Notify.show("vol", "音量", String(G.volume), "vol");
    if (q.get("tone")) {
      G.group = 1; G.toneKind = q.get("tone");
      AudioEng.playTone(G.toneKind);
    } else {
      G.group = 2;
    }
  })();
  for (const el of document.querySelectorAll(".k17")) {
    el.classList.toggle("silver", G.bodyColor === "silver");
    el.classList.toggle("black", G.bodyColor === "black");
  }
  for (const b of document.querySelectorAll("[data-body]")) b.classList.toggle("on", b.dataset.body === G.bodyColor);
  G.bootMs = G.nowMs = performance.now();
  G.lastDataMs = G.nowMs;
  AudioEng.ensure();
  setGroup(G.group);
  if (G.group === 2) {
    if (G.demoMode !== "cycle" && G.demoMode !== "fireworks" && G.demoMode !== "notify") G.demoMode = "cycle";
  }
  refreshKnobVisuals();
  refreshChips();
  /* expose hooks for automation / debugging */
  window.__w001 = {
    G, Devices, FW, Notify, AudioEng,
    setGroup, setDemo(m) { setGroup(2); G.demoMode = m; refreshChips(); },
    setSub(s) { G.cycleSub = s; },
    setTone(k) { setGroup(1); G.toneKind = k; G.fileName = null; G.fileDsd = false; G.fileIs441 = false; G.fileRate = 0; AudioEng.playTone(k); for (const o of document.querySelectorAll("[data-tone]")) o.classList.toggle("on", o.dataset.tone === k); updateSrcNow(); },
    setVolume(v) { G.volume = v; AudioEng.setVolume(v); refreshKnobVisuals(); refreshChips(); },
    setBody(c) { G.bodyColor = c; for (const el of document.querySelectorAll(".k17")) { el.classList.toggle("silver", c === "silver"); el.classList.toggle("black", c === "black"); } },
    tick,
    ready: () => readyFlag.dataset.ready === "1"
  };
  /* scripted screenshot mode: advance N ticks synchronously (icons paint in once loaded) */
  const qticks = new URLSearchParams(location.search).get("ticks");
  if (qticks) {
    const n = parseInt(qticks, 10) || 0;
    for (let i = 0; i < n; i++) tick();
    if (readyFlag) readyFlag.dataset.ready = "1";
    /* once icon bitmaps arrive, repaint a few frames so the topbar icons appear */
    const names = Object.keys(K17_ICONS);
    let loaded = 0;
    const maybe = () => {
      loaded++;
      if (loaded >= names.length) { for (let i = 0; i < 4; i++) tick(); }
    };
    for (const nm of names) {
      const im = iconImg(nm);
      if (im && im.complete && im.naturalWidth > 0) maybe();
      else { im.onload = maybe; im.onerror = maybe; }
    }
  }
  let last = performance.now(), acc = 0;
  function raf(now) {
    let dt = now - last; last = now;
    if (dt > 200) dt = 200;
    acc += dt;
    while (acc >= 40) { tick(); acc -= 40; }
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
