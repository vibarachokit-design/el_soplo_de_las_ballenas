/* Soplo — demo (capítulos 1 a 3). HTML5 Canvas, sin dependencias. */
'use strict';

const W = 1280, H = 720;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let pxScale = 1;

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const s = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = W * s + 'px';
  cv.style.height = H * s + 'px';
  cv.width = Math.round(W * s * dpr);
  cv.height = Math.round(H * s * dpr);
  pxScale = s * dpr;
}
addEventListener('resize', fit);
fit();

// ------------------------------------------------------------------ utils
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FONT = '"Baloo 2", "Trebuchet MS", system-ui, sans-serif';
const C = {
  sand: '#E8C38A', ochre: '#C98B4F', deep: '#0E4C6E', teal: '#2A9DB5', coral: '#F28C6B',
  ink: '#10242f', white: '#ffffff', cream: '#fff6e6', good: '#3fbf7f', bad: '#e5533d', night: '#08202d',
};

// ----------------------------------------------------------------- assets
const SRC = {};
for (const n of ['cielo', 'mar', 'baranda', 'binoculares', 'sub_superficie', 'sub_lejano', 'sub_fondo', 'particulas', 'mapa']) SRC[n] = `bg/${n}`;
for (const n of ['titulo', 'completado', 'cap1', 'cap2', 'cap3', 'sabias_mandibula', 'sabias_barbas', 'sabias_surgencia',
  'sabias_distancia', 'sabias_barco_lento', 'sabias_foto_id']) SRC[n] = `screens/${n}`;
for (const n of ['nadar', 'alimentarse', 'estados', 'soplos', 'siluetas', 'ballena_arriba', 'ballena_sumergida', 'aletas']) SRC[n] = `sprites/${n}`;
for (const n of ['krill', 'anchovetas', 'surgencia', 'red', 'bolsa', 'botellas', 'boya']) SRC[n] = `items/${n}`;
for (const n of ['emblema', 'barra_energia', 'medidor_aire', 'velocimetro']) SRC[n] = `ui/${n}`;
for (const b of ['granelero', 'portacontenedores', 'pesquero', 'lancha_jugador']) {
  for (const v of ['detenido', 'lento_estela_corta', 'rapido_estela_larga']) SRC[`${b}_${v}`] = `barcos/${b}_${v}`;
}
for (const n of ['binoculares', 'camara', 'corazon_ballena', 'krill', 'soplo', 'catalogo', 'barco_lento', 'cola']) SRC['i_' + n] = `icons/${n}`;

const SHEETS = {
  nadar: { cw: 512, ch: 256, cols: 8, n: 8 },
  alimentarse: { cw: 256, ch: 160, cols: 6, n: 6 },
  estados: { cw: 768, ch: 256, cols: 1, n: 3 },
  soplos: { cw: 256, ch: 256, cols: 5, n: 20 },
  siluetas: { cw: 256, ch: 256, cols: 4, n: 16 },
  ballena_arriba: { cw: 192, ch: 320, cols: 4, n: 8 },
  aletas: { cw: 256, ch: 256, cols: 4, n: 12 },
};
const IMG = {};
let loaded = 0;
const total = Object.keys(SRC).length;

function loadAll() {
  const one = (k, tries) => new Promise((res, rej) => {
    const im = new Image();
    let done = false;
    const fail = () => {
      if (done) return; done = true;
      if (tries > 1) setTimeout(() => one(k, tries - 1).then(res, rej), 400);
      else rej(new Error('No se pudo cargar ' + SRC[k]));
    };
    const timer = setTimeout(fail, 15000);
    im.onload = () => { if (done) return; done = true; clearTimeout(timer); IMG[k] = im; loaded++; res(); };
    im.onerror = () => { clearTimeout(timer); fail(); };
    im.src = `assets/${SRC[k]}.webp` + (tries < 3 ? `?r=${tries}` : '');
  });
  return Promise.all(Object.keys(SRC).map((k) => one(k, 3)));
}

// Caja con contenido (alfa) de un cuadro: sirve para igualar el largo de la ballena entre láminas.
const BOX = {};
function frameBox(sheet, idx) {
  const key = sheet + ':' + idx;
  if (BOX[key]) return BOX[key];
  const sh = SHEETS[sheet], img = IMG[sheet];
  const c = document.createElement('canvas');
  c.width = sh.cw; c.height = sh.ch;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, (idx % sh.cols) * sh.cw, Math.floor(idx / sh.cols) * sh.ch, sh.cw, sh.ch, 0, 0, sh.cw, sh.ch);
  const d = g.getImageData(0, 0, sh.cw, sh.ch).data;
  let x0 = sh.cw, y0 = sh.ch, x1 = 0, y1 = 0;
  for (let y = 0; y < sh.ch; y++) for (let x = 0; x < sh.cw; x++) {
    if (d[(y * sh.cw + x) * 4 + 3] > 80) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return (BOX[key] = x1 > x0 ? { x0, y0, x1: x1 + 1, y1: y1 + 1, w: x1 + 1 - x0, h: y1 + 1 - y0 } : { x0: 0, y0: 0, x1: sh.cw, y1: sh.ch, w: sh.cw, h: sh.ch });
}

// ---------------------------------------------------------------- drawing
function drawCell(sheet, idx, x, y, s, o = {}) {
  const sh = SHEETS[sheet], img = IMG[sheet];
  const sx = (idx % sh.cols) * sh.cw, sy = Math.floor(idx / sh.cols) * sh.ch;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  const ay = o.anchor === 'bottom' ? sh.ch : sh.ch / 2;
  ctx.drawImage(img, sx, sy, sh.cw, sh.ch, -sh.cw / 2 * s, -ay * s, sh.cw * s, sh.ch * s);
  ctx.restore();
}
function drawImg(name, x, y, s, o = {}) {
  const img = IMG[name];
  const w = img.width * s, h = img.height * s;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(img, -w / 2, o.anchor === 'bottom' ? -h : o.anchor === 'top' ? 0 : -h / 2, w, h);
  ctx.restore();
}
function cover(name, alpha = 1) {
  const img = IMG[name], s = Math.max(W / img.width, H / img.height);
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
}
// Franja que se repite en horizontal (las capas ya vienen preparadas para empalmar).
function tiled(name, off, y, h, alpha = 1) {
  const img = IMG[name], s = h / img.height, w = img.width * s;
  const o = ((off % w) + w) % w;
  ctx.save(); ctx.globalAlpha = alpha;
  for (let x = -o; x < W; x += w) ctx.drawImage(img, x, y, w + 1, h);
  ctx.restore();
}
function text(str, x, y, size, color = C.white, o = {}) {
  ctx.save();
  ctx.font = `${o.weight || 800} ${size}px ${FONT}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.baseline || 'middle';
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.strokeW || size / 5; ctx.strokeStyle = o.stroke; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function wrap(str, maxW, size, weight = 600) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  const out = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  ctx.restore();
  return out;
}
function paragraph(str, x, y, maxW, size, color = C.white, o = {}) {
  const lines = wrap(str, maxW, size, o.weight || 600);
  const lh = size * (o.lh || 1.28);
  lines.forEach((l, i) => text(l, x, y + i * lh, size, color, { weight: o.weight || 600, align: o.align || 'left', baseline: 'top', stroke: o.stroke, strokeW: o.strokeW }));
  return lines.length * lh;
}
function roundRect(x, y, w, h, r, fill, stroke, lw = 4) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function bar(x, y, w, h, frac, color, back = 'rgba(0,0,0,.35)') {
  roundRect(x, y, w, h, h / 2, back);
  if (frac > 0) roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2, color);
  roundRect(x, y, w, h, h / 2, null, 'rgba(255,255,255,.85)', 3);
}
function star(x, y, r, filled) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffcf4a' : 'rgba(255,255,255,.18)';
  ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = filled ? '#b8730f' : 'rgba(255,255,255,.6)'; ctx.stroke();
  ctx.restore();
}
function panel(x, y, w, h, fill = 'rgba(8,32,45,.88)') {
  roundRect(x, y + 8, w, h, 26, 'rgba(0,0,0,.25)');
  roundRect(x, y, w, h, 26, fill, 'rgba(255,255,255,.9)', 4);
}

// ------------------------------------------------------------------ input
const keys = {}, pressed = {};
const ptr = { x: W / 2, y: H / 2, down: false, tap: false, sx: 0, sy: 0, moved: 0 };
const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', (e) => {
  if (!e.repeat) pressed[e.code] = true;
  keys[e.code] = true;
  if (GAME_KEYS.includes(e.code)) e.preventDefault();
  unlockAudio();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; ptr.down = false; if (scene && scene.pausable && !paused) paused = true; });
function ptrPos(e) {
  const r = cv.getBoundingClientRect();
  ptr.x = (e.clientX - r.left) / r.width * W;
  ptr.y = (e.clientY - r.top) / r.height * H;
}
cv.addEventListener('pointerdown', (e) => {
  ptrPos(e); ptr.down = true; ptr.tap = true; ptr.sx = ptr.x; ptr.sy = ptr.y; ptr.moved = 0;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
  unlockAudio();
});
cv.addEventListener('pointermove', (e) => { const px = ptr.x, py = ptr.y; ptrPos(e); if (ptr.down) ptr.moved += Math.hypot(ptr.x - px, ptr.y - py); });
const ptrUp = () => { ptr.down = false; };
cv.addEventListener('pointerup', ptrUp);
cv.addEventListener('pointercancel', ptrUp);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
const hit = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

// Botones registrados al dibujar; se evalúan en el siguiente update.
let buttons = [], nextButtons = [];
function button(label, x, y, w, h, cb, o = {}) {
  const hover = hit({ x, y, w, h }, ptr.x, ptr.y);
  roundRect(x, y + 6, w, h, h / 2, 'rgba(0,0,0,.25)');
  roundRect(x, y, w, h, h / 2, o.color || (hover ? '#ffb08f' : C.coral), C.white, 4);
  text(label, x + w / 2, y + h / 2 + 2, o.size || 30, C.white, { stroke: 'rgba(60,20,10,.35)', strokeW: 4 });
  nextButtons.push({ x, y, w, h, cb, key: o.key });
}
function roundButton(glyph, x, y, r, cb, o = {}) {
  roundRect(x - r, y - r, r * 2, r * 2, r, o.fill || 'rgba(8,32,45,.6)', 'rgba(255,255,255,.8)', 3);
  if (o.icon) drawImg(o.icon, x, y, (r * 1.5) / 128);
  else text(glyph, x, y + 2, r * 0.95, C.white);
  nextButtons.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, cb, key: o.key });
}
function handleButtons() {
  for (const b of buttons) if (b.key && pressed[b.key]) { sfx('click'); b.cb(); return true; }
  if (!ptr.tap) return false;
  for (const b of buttons) if (hit(b, ptr.x, ptr.y)) { ptr.tap = false; ptr.down = false; sfx('click'); b.cb(); return true; }
  return false;
}

// ------------------------------------------------------------------ audio
// Todo el sonido se sintetiza (la demo no trae archivos de audio todavía).
let actx = null, master = null, muted = false, ambGain = null, ambSrc = null, ambFilter = null;
try { muted = localStorage.getItem('soplo_mute') === '1'; } catch (_) { /* sin almacenamiento */ }
function unlockAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(actx.destination);
    startAmbient();
  } catch (_) { actx = null; }
}
function setMuted(m) {
  muted = m;
  try { localStorage.setItem('soplo_mute', m ? '1' : '0'); } catch (_) { /* sin almacenamiento */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, actx.currentTime, 0.05);
}
function noiseBuffer(sec) {
  const b = actx.createBuffer(1, actx.sampleRate * sec, actx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  return b;
}
function tone(f, dur, type = 'sine', vol = 0.3, f2 = null, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, freq, vol = 0.3, q = 0.8, freq2 = null, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuffer(dur + 0.1); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
}
function sfx(name) {
  if (!actx || muted) return;
  switch (name) {
    case 'click': tone(660, 0.08, 'triangle', 0.18); break;
    case 'spout': noise(0.9, 900, 0.5, 0.6, 2400); break;
    case 'breath': noise(0.7, 600, 0.5, 0.5, 1800); tone(90, 0.5, 'sine', 0.15, 60); break;
    case 'good': tone(523, 0.12, 'triangle', 0.25); tone(784, 0.2, 'triangle', 0.25, null, 0.1); break;
    case 'great': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.22, null, i * 0.08)); break;
    case 'bad': tone(220, 0.25, 'sawtooth', 0.12, 150); break;
    case 'gulp': noise(0.35, 300, 0.6, 1.2, 120); tone(140, 0.25, 'sine', 0.25, 70); break;
    case 'hurt': tone(300, 0.3, 'square', 0.12, 120); noise(0.3, 500, 0.3); break;
    case 'horn': tone(98, 0.9, 'sawtooth', 0.12); tone(147, 0.9, 'sawtooth', 0.08); break;
    case 'radio': noise(0.15, 2500, 0.25, 2); tone(880, 0.08, 'square', 0.08, null, 0.15); tone(1100, 0.08, 'square', 0.08, null, 0.25); break;
    case 'camera': noise(0.06, 4000, 0.4, 1.5); noise(0.08, 3000, 0.3, 1.5, null, 0.09); break;
    case 'whale': tone(320, 1.4, 'sine', 0.16, 180); tone(330, 1.4, 'sine', 0.08, 520, 0.2); break;
    case 'zoom': tone(400, 0.12, 'sine', 0.12, 700); break;
  }
}
function startAmbient() {
  if (!actx) return;
  ambSrc = actx.createBufferSource(); ambSrc.buffer = noiseBuffer(4); ambSrc.loop = true;
  ambFilter = actx.createBiquadFilter(); ambFilter.type = 'lowpass'; ambFilter.frequency.value = 500;
  ambGain = actx.createGain(); ambGain.gain.value = 0;
  ambSrc.connect(ambFilter); ambFilter.connect(ambGain); ambGain.connect(master); ambSrc.start();
}
function ambient(kind) {   // 'costa' olas, 'mar' bajo el agua, 'bahia', null
  if (!ambGain) return;
  const t = actx.currentTime;
  const cfg = { costa: [0.22, 700], mar: [0.28, 260], bahia: [0.16, 900] }[kind] || [0, 500];
  ambGain.gain.setTargetAtTime(cfg[0], t, 0.6);
  ambFilter.frequency.setTargetAtTime(cfg[1], t, 0.6);
}

// -------------------------------------------------------------- guardado
const SAVE_KEY = 'soplo_demo_v1';
let save = { name: null, stars: {}, best: {} };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (_) { /* sin datos */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) { /* sin almacenamiento */ } }
const whaleName = () => save.name || 'tu ballena';

// ----------------------------------------------------------- escenas base
let scene = null, nextScene = null, fade = 0, paused = false, time = 0;
function go(s) { nextScene = s; }

// Mensajes de la bióloga (abajo de la pantalla).
function makeTutor(lines) {
  return { queue: lines.slice(), cur: null, t: 0 };
}
function tutorUpdate(tu, dt) {
  if (!tu.cur && tu.queue.length) { tu.cur = tu.queue.shift(); tu.t = 0; }
  if (tu.cur) { tu.t += dt; if (tu.t > (tu.cur.dur || 6)) tu.cur = null; }
}
function tutorSay(tu, str, dur = 5, front = true) {
  const m = { text: str, dur };
  if (front) { tu.queue.unshift(m); tu.cur = null; } else tu.queue.push(m);
}
function tutorDraw(tu, y = H - 112) {
  if (!tu.cur) return;
  const a = clamp(Math.min(tu.t * 4, (tu.cur.dur - tu.t) * 3), 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  const lines = wrap(tu.cur.text, 860, 26);
  const h = 30 + lines.length * 33;
  panel(170, y - h + 60, 940, h, 'rgba(255,246,230,.96)');
  roundRect(186, y - h + 74, 60, 60, 30, C.teal, C.white, 3);
  drawImg('i_binoculares', 216, y - h + 104, 0.36);
  text('Paula, bióloga', 262, y - h + 84, 18, C.deep, { align: 'left' });
  lines.forEach((l, i) => text(l, 262, y - h + 112 + i * 33, 26, C.ink, { align: 'left', weight: 600 }));
  ctx.restore();
}

let toasts = [];
function toast(str, color = C.white, y = 150) { toasts.push({ str, color, y, t: 0 }); }
function drawToasts(dt) {
  toasts = toasts.filter((m) => (m.t += dt) < 2.2);
  const y0 = toasts.length ? toasts[0].y : 0;
  toasts.forEach((m, i) => {
    const a = clamp(Math.min(m.t * 5, (2.2 - m.t) * 2), 0, 1);
    const y = y0 + i * 52 - m.t * 10;
    ctx.font = `800 34px ${FONT}`;
    const w = ctx.measureText(m.str).width + 48;
    ctx.save(); ctx.globalAlpha = a * 0.82;
    roundRect(W / 2 - w / 2, y - 25, w, 48, 24, 'rgba(8,32,45,1)');
    ctx.restore();
    text(m.str, W / 2, y, 34, m.color, { alpha: a, stroke: 'rgba(0,0,0,.55)', strokeW: 7 });
  });
}

function drawHearts(n, max, x, y) {
  for (let i = 0; i < max; i++) drawImg('i_corazon_ballena', x + i * 50, y, 0.38, { alpha: i < n ? 1 : 0.25 });
}
function drawTimer(t, max, x, y, w = 260) {
  bar(x, y, w, 22, t / max, t < 15 ? C.coral : C.sand);
  text(`${Math.ceil(t)} s`, x + w + 14, y + 12, 24, C.white, { align: 'left', stroke: 'rgba(0,0,0,.5)', strokeW: 5 });
}
function hudButtons(s) {
  roundButton('II', W - 50, 46, 30, () => { paused = true; }, { key: 'Escape' });
  roundButton(muted ? '×' : '♪', W - 120, 46, 30, () => setMuted(!muted));
}

// ------------------------------------------------------------ capítulos
const CHAPTERS = [
  { n: 1, title: 'El primer soplo', img: 'cap1', place: 'Costanera de Mejillones',
    text: 'Desde la costanera se pueden ver ballenas. Hay que saber mirar: cuando una ballena respira, lanza un soplo de vapor que dura pocos segundos.',
    goal: 'Encuentra soplos en el horizonte e identifica 5 ballenas.', make: () => new Chapter1(),
    facts: [
      { img: 'sabias_mandibula', title: 'Una cara de dos colores', text: 'La ballena fin tiene la mandíbula derecha blanca y la izquierda oscura. Ninguna otra ballena tiene la cara así, por eso es una buena pista para reconocerla.' },
      { img: 'sabias_foto_id', title: 'Cada aleta es única', text: 'Las aletas y las colas de las ballenas tienen muescas, cicatrices y manchas diferentes. Los investigadores las fotografían y las comparan con un catálogo para saber si una ballena volvió a la bahía.' }] },
  { n: 2, title: 'Aguas frías', img: 'cap2', place: 'Centro de la bahía',
    text: 'Frente a Mejillones sube agua fría desde el fondo del mar, cargada de nutrientes. Ahí crece el plancton y se juntan el krill y los peces pequeños.',
    goal: 'Llena la energía de tu ballena comiendo krill, sin olvidar subir a respirar.', make: () => new Chapter2(),
    facts: [
      { img: 'sabias_surgencia', title: 'La surgencia', text: 'El viento empuja el agua de la superficie mar adentro y, para reemplazarla, sube agua fría del fondo llena de nutrientes. Eso se llama surgencia, y es la razón por la que la bahía de Mejillones tiene tanta vida.' },
      { img: 'sabias_barbas', title: 'Sin dientes', text: 'La ballena fin no tiene dientes. Tiene barbas, unas láminas que funcionan como un colador: toma un gran trago de agua con krill, expulsa el agua y se queda con la comida.' }] },
  { n: 3, title: 'Barcos lentos', img: 'cap3', place: 'Puerto Angamos',
    text: 'La bahía también es de los barcos. Los grandes buques entran y salen del puerto, y las ballenas suben a respirar justo en su camino.',
    goal: 'Pide por radio a los barcos que bajen la velocidad cerca de las ballenas y fotografíalas sin molestarlas.', make: () => new Chapter3(),
    facts: [
      { img: 'sabias_barco_lento', title: 'Más lento, más seguro', text: 'Un barco que va más lento le da tiempo a la ballena para alejarse y, si llega a haber un choque, el daño es mucho menor. Por eso en varias rutas del mundo se pide a los barcos bajar la velocidad donde hay ballenas.' },
      { img: 'sabias_distancia', title: 'Mirar sin molestar', text: 'Para ver ballenas desde una embarcación hay que acercarse despacio, por el costado y dejarles espacio, sin cortarles el camino. En Chile las ballenas están protegidas por ley.' }] },
];

// ------------------------------------------------------------- pantallas
class Loading {
  draw() {
    ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
    text('Soplo', W / 2, H / 2 - 40, 90, C.white);
    bar(W / 2 - 200, H / 2 + 40, 400, 24, loaded / total, C.teal);
    text('Cargando la bahía…', W / 2, H / 2 + 100, 26, C.sand);
  }
}

class Title {
  constructor() { this.t = 0; ambient('costa'); }
  update(dt) { this.t += dt; }
  draw() {
    cover('titulo');
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(8,32,45,.55)'); g.addColorStop(0.45, 'rgba(8,32,45,0)'); g.addColorStop(1, 'rgba(8,32,45,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawImg('emblema', 190, 150, 0.42 + Math.sin(this.t * 1.6) * 0.006);
    text('Soplo', 330, 120, 112, C.white, { align: 'left', stroke: 'rgba(8,32,45,.6)', strokeW: 12 });
    text('Las ballenas de la bahía de Mejillones', 336, 200, 32, C.sand, { align: 'left', stroke: 'rgba(8,32,45,.7)', strokeW: 7 });
    text('DEMO · 3 de 8 capítulos', 336, 244, 20, C.white, { align: 'left', alpha: 0.85 });
    const cw = 360, gap = 28, x0 = (W - (cw * 3 + gap * 2)) / 2, y0 = 360;
    CHAPTERS.forEach((ch, i) => {
      const x = x0 + i * (cw + gap), y = y0;
      const hover = hit({ x, y, w: cw, h: 300 }, ptr.x, ptr.y);
      roundRect(x, y + 8, cw, 300, 22, 'rgba(0,0,0,.3)');
      roundRect(x, y - (hover ? 6 : 0), cw, 300, 22, C.cream, C.white, 4);
      const yy = y - (hover ? 6 : 0);
      ctx.save(); ctx.beginPath(); ctx.roundRect(x + 10, yy + 10, cw - 20, 180, 14); ctx.clip();
      const img = IMG[ch.img]; ctx.drawImage(img, 0, 0, img.width, img.width * 180 / (cw - 20), x + 10, yy + 10, cw - 20, 180);
      ctx.restore();
      text(`Capítulo ${ch.n}`, x + 22, yy + 214, 20, C.teal, { align: 'left' });
      text(ch.title, x + 22, yy + 246, 34, C.ink, { align: 'left' });
      for (let k = 0; k < 3; k++) star(x + cw - 92 + k * 32, yy + 214, 13, (save.stars[ch.n] || 0) > k);
      text(ch.place, x + 22, yy + 278, 19, C.deep, { align: 'left', weight: 600 });
      nextButtons.push({ x, y, w: cw, h: 300, cb: () => go(new Intro(ch)) });
    });
    text('Toca un capítulo para jugar', W / 2, H - 28, 22, C.white, { alpha: 0.8 });
    roundButton(muted ? '×' : '♪', W - 50, 46, 30, () => setMuted(!muted));
  }
}

class Intro {
  constructor(ch) { this.ch = ch; this.t = 0; }
  update(dt) { this.t += dt; if (pressed.Enter || pressed.Space) go(this.ch.make()); }
  draw() {
    cover(this.ch.img);
    const g = ctx.createLinearGradient(0, 260, 0, H);
    g.addColorStop(0, 'rgba(8,32,45,0)'); g.addColorStop(0.5, 'rgba(8,32,45,.88)'); g.addColorStop(1, 'rgba(8,32,45,.96)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text(`CAPÍTULO ${this.ch.n} · ${this.ch.place.toUpperCase()}`, 80, 410, 22, C.sand, { align: 'left' });
    text(this.ch.title, 76, 462, 72, C.white, { align: 'left', stroke: 'rgba(8,32,45,.5)', strokeW: 10 });
    paragraph(this.ch.text.replace('tu ballena', whaleName()), 80, 510, 700, 25, C.white);
    roundRect(820, 470, 400, 150, 18, 'rgba(42,157,181,.25)', 'rgba(255,255,255,.7)', 3);
    text('Tu misión', 844, 498, 22, C.sand, { align: 'left' });
    paragraph(this.ch.goal, 844, 520, 356, 23, C.white);
    button('Jugar', 980, 640, 240, 64, () => go(this.ch.make()), { key: 'Enter' });
    button('Volver', 80, 640, 180, 64, () => go(new Title()), { color: 'rgba(14,76,110,.9)', size: 26 });
  }
}

class Result {
  constructor(ch, ok, score, stars, lines) {
    this.ch = ch; this.ok = ok; this.score = score; this.stars = stars; this.lines = lines; this.t = 0;
    if (ok) {
      save.stars[ch.n] = Math.max(save.stars[ch.n] || 0, stars);
      save.best[ch.n] = Math.max(save.best[ch.n] || 0, score);
      persist(); sfx('great');
    } else sfx('bad');
    ambient(null);
  }
  update(dt) { this.t += dt; }
  draw() {
    if (this.ok) {
      // la ilustración trae su propio panel a la derecha: se usa solo la parte izquierda
      const img = IMG.completado, k = 0.64;
      ctx.drawImage(img, 0, img.height * 0.08, img.width * k, img.height * k, 0, 0, W, H);
    } else cover(this.ch.img);
    ctx.fillStyle = 'rgba(8,32,45,.35)'; ctx.fillRect(0, 0, W, H);
    panel(700, 70, 520, 580);
    text(this.ok ? '¡Capítulo completado!' : 'Casi lo logras', 960, 128, 42, this.ok ? C.sand : C.coral);
    text(this.ch.title, 960, 176, 28, C.white, { weight: 600 });
    for (let k = 0; k < 3; k++) {
      const pop = clamp((this.t - 0.3 - k * 0.25) * 4, 0, 1);
      star(870 + k * 90, 250, 34 * (0.6 + 0.4 * pop), this.ok && this.stars > k && pop > 0.5);
    }
    text(`${this.score} puntos`, 960, 322, 36, C.white);
    this.lines.forEach((l, i) => text(l, 760, 380 + i * 38, 24, C.cream, { align: 'left', weight: 600 }));
    if (this.ok) {
      button('Continuar', 830, 560, 260, 64, () => go(new Facts(this.ch, 0)), { key: 'Enter' });
      text(`Récord: ${save.best[this.ch.n] || this.score}`, 960, 534, 20, C.sand, { weight: 600 });
    } else {
      button('Reintentar', 740, 560, 230, 64, () => go(this.ch.make()), { key: 'Enter' });
      button('Menú', 990, 560, 170, 64, () => go(new Title()), { color: 'rgba(14,76,110,.9)', size: 26 });
    }
  }
}

class Facts {
  constructor(ch, i) { this.ch = ch; this.i = i; sfx('good'); }
  next() {
    if (this.i + 1 < this.ch.facts.length) return go(new Facts(this.ch, this.i + 1));
    const nxt = CHAPTERS[this.ch.n];
    go(nxt ? new Intro(nxt) : new DemoEnd());
  }
  update() {}
  draw() {
    const f = this.ch.facts[this.i];
    cover(this.ch.img); ctx.fillStyle = 'rgba(8,32,45,.75)'; ctx.fillRect(0, 0, W, H);
    panel(90, 80, 1100, 560, C.cream);
    ctx.save(); ctx.beginPath(); ctx.roundRect(120, 110, 500, 500, 18); ctx.clip();
    ctx.drawImage(IMG[f.img], 120, 110, 500, 500); ctx.restore();
    text('¿SABÍAS QUE…?', 660, 150, 24, C.teal, { align: 'left' });
    text(f.title, 660, 200, 44, C.ink, { align: 'left' });
    paragraph(f.text, 660, 240, 490, 27, C.ink, { lh: 1.35 });
    text(`${this.i + 1} / ${this.ch.facts.length}`, 660, 560, 22, C.deep, { align: 'left' });
    button('Seguir', 930, 540, 220, 64, () => this.next(), { key: 'Enter' });
  }
}

class DemoEnd {
  constructor() { this.t = 0; sfx('whale'); ambient('costa'); }
  update(dt) { this.t += dt; }
  draw() {
    cover('titulo'); ctx.fillStyle = 'rgba(8,32,45,.6)'; ctx.fillRect(0, 0, W, H);
    panel(190, 90, 900, 520);
    drawImg('emblema', 640, 190, 0.26);
    text(`¡Gracias por cuidar a ${whaleName()}!`, 640, 300, 40, C.sand);
    paragraph('Terminaste la demo de Soplo. El juego completo tiene 8 capítulos: rescates de redes, saltos de jorobadas frente al Morro, el canto de las ballenas, la rara visita de la ballena azul y una ruta de miradores reales en la comuna.', 250, 340, 780, 25, C.white, { align: 'left', lh: 1.35 });
    button('Volver al menú', 500, 520, 280, 64, () => go(new Title()), { key: 'Enter' });
  }
}

class NamePick {
  constructor(after) {
    this.after = after;
    this.names = ['Angamos', 'Camanchaca', 'Brisa', 'Salitre'];
  }
  update() {}
  draw() {
    ctx.fillStyle = 'rgba(8,32,45,.8)'; ctx.fillRect(0, 0, W, H);
    panel(240, 110, 800, 500);
    drawCell('estados', 2, 640, 230, 0.75);
    text('Ponle nombre a tu ballena', 640, 350, 44, C.sand);
    paragraph('Es una ballena fin joven y la acompañarás en los próximos capítulos.', 640, 385, 640, 24, C.white, { align: 'center' });
    this.names.forEach((n, i) => {
      button(n, 300 + (i % 2) * 350, 450 + Math.floor(i / 2) * 80, 320, 64, () => { save.name = n; persist(); sfx('whale'); this.after(); });
    });
  }
}

// ------------------------------------------------------------ capítulo 1
// Modo Costa: mirar el horizonte, tocar los soplos e identificar la especie.
const SPECIES = [
  { name: 'Ballena fin', hint: 'soplo alto y recto', w: 0.6 },
  { name: 'Ballena jorobada', hint: 'soplo bajo y ancho', w: 0.25 },
  { name: 'Ballena azul', hint: 'el soplo más alto de todos', w: 0.07 },
  { name: 'Cachalote', hint: 'soplo inclinado hacia adelante', w: 0.08 },
];
function pickSpecies() {
  let r = Math.random();
  for (let i = 0; i < SPECIES.length; i++) { r -= SPECIES[i].w; if (r <= 0) return i; }
  return 0;
}

class Chapter1 {
  constructor() {
    this.ch = CHAPTERS[0]; this.pausable = true;
    this.k = 0.9;                                   // escala de la capa de mar
    this.horizon = 300;
    this.seaW = IMG.mar.width * this.k;
    this.cam = (this.seaW - W) / 2; this.camV = 0;
    this.zoom = 1; this.zoomOn = false;
    this.spouts = []; this.next = 2.5; this.spawned = 0;
    this.time = 150; this.maxTime = 150;
    this.goal = 5; this.correct = 0; this.wrong = 0; this.score = 0; this.seen = new Set();
    this.modal = null; this.done = false;
    this.tutor = makeTutor([
      { text: 'Mira el horizonte. Cuando una ballena respira lanza un soplo de vapor. ¡Tócalo antes de que se disipe!', dur: 6 },
      { text: 'Arrastra la pantalla o usa las flechas para mirar hacia los lados.', dur: 5 },
      { text: 'Los soplos lejanos se ven pequeños. Usa los binoculares (botón de abajo o tecla B) para verlos mejor.', dur: 6 },
    ]);
    ambient('costa');
  }
  spawn() {
    const sp = this.spawned < 2 ? 0 : pickSpecies();
    const lo = clamp(this.cam - 100, 60, this.seaW - 60), hi = clamp(this.cam + W + 100, 60, this.seaW - 60);
    this.spouts.push({ sp, wx: rand(lo, hi), d: Math.random(), t: 0, life: 4.6, tapped: false });
    this.spawned++;
    sfx('spout');
  }
  // Pantalla -> mundo (deshace el zoom de los binoculares).
  toWorld(x, y) { const z = this.zoom; return { x: (x - W / 2) / z + W / 2, y: (y - 330) / z + 330 }; }
  spoutGeom(s) {
    const sc = 0.22 + s.d * 0.26;
    return { x: s.wx - this.cam, y: this.horizon + 8 + s.d * 60, sc };
  }
  update(dt) {
    if (this.modal) return this.modal.update(dt);
    tutorUpdate(this.tutor, dt);
    this.time -= dt;
    // cámara
    let v = 0;
    if (keys.ArrowLeft || keys.KeyA) v -= 1;
    if (keys.ArrowRight || keys.KeyD) v += 1;
    this.camV = lerp(this.camV, v * 520, clamp(dt * 8, 0, 1));
    this.cam += this.camV * dt;
    if (ptr.down && ptr.moved > 14 && ptr.y < H - 120) { this.cam -= (ptr.x - (this.lastPx ?? ptr.x)) / this.zoom; ptr.tap = false; }
    this.lastPx = ptr.down ? ptr.x : null;
    this.cam = clamp(this.cam, 0, this.seaW - W);
    if (pressed.KeyB || pressed.Space) this.toggleZoom();
    this.zoom = lerp(this.zoom, this.zoomOn ? 2.3 : 1, clamp(dt * 7, 0, 1));
    // soplos
    this.next -= dt;
    if (this.next <= 0 && this.spouts.length < 2) { this.spawn(); this.next = rand(2.6, 4.6); }
    for (const s of this.spouts) s.t += dt;
    this.spouts = this.spouts.filter((s) => s.t < s.life && !s.tapped);
    // toque sobre un soplo
    if (ptr.tap && !ptr.down && ptr.moved < 14) {
      ptr.tap = false;
      const p = this.toWorld(ptr.x, ptr.y);
      for (const s of this.spouts) {
        if (s.t > 3.2) continue;
        const g = this.spoutGeom(s), w = 150 * g.sc + 30 / this.zoom, h = 250 * g.sc;
        if (Math.abs(p.x - g.x) < w && p.y < g.y + 20 && p.y > g.y - h) {
          s.tapped = true; sfx('good');
          this.modal = new IdModal(this, s);
          return;
        }
      }
    }
    if (this.correct >= this.goal && !this.done) {
      this.done = true;
      this.finT = 1.6;
      tutorSay(this.tutor, '¡Excelente ojo! Ahora veamos si puedes reconocer a una ballena en particular.', 3);
    }
    if (this.done && this.finT != null) { this.finT -= dt; if (this.finT <= 0) { this.finT = null; this.modal = new FinModal(this); } }
    if (this.time <= 0 && !this.done) {
      go(new Result(this.ch, false, this.score, 0, [`Ballenas identificadas: ${this.correct} de ${this.goal}`, 'Mira con calma: los soplos se repiten.']));
    }
  }
  toggleZoom() { this.zoomOn = !this.zoomOn; sfx('zoom'); }
  finish() {
    const stars = this.wrong === 0 && this.time > 60 ? 3 : this.wrong <= 2 ? 2 : 1;
    this.score += Math.round(this.time) * 5;
    go(new Result(this.ch, true, this.score, stars, [
      `Ballenas identificadas: ${this.correct}`,
      `Especies distintas: ${this.seen.size}`,
      `Errores: ${this.wrong}`,
      `Tiempo sobrante: ${Math.round(this.time)} s`]));
  }
  drawWorld() {
    cover('cielo');
    ctx.save();
    ctx.translate(W / 2, 330); ctx.scale(this.zoom, this.zoom); ctx.translate(-W / 2, -330);
    const img = IMG.mar;
    ctx.drawImage(img, -this.cam, this.horizon - 402, img.width * this.k, img.height * this.k);
    // soplos (los más lejanos primero)
    for (const s of this.spouts.slice().sort((a, b) => a.d - b.d)) {
      const g = this.spoutGeom(s);
      const far = this.zoomOn ? 1 : 0.55 + s.d * 0.45;
      const t = s.t;
      if (t < 2.6) {
        const f = Math.min(4, Math.floor(t / 0.52));
        drawCell('soplos', s.sp * 5 + f, g.x, g.y, g.sc, { anchor: 'bottom', alpha: far * clamp(t * 6, 0, 1) });
      } else {
        const f = 1 + Math.min(2, Math.floor((t - 2.6) / 0.66));
        drawCell('siluetas', s.sp * 4 + f, g.x, g.y, g.sc, { anchor: 'bottom', alpha: far * clamp((s.life - t) * 2, 0, 1) });
      }
    }
    ctx.restore();
    if (this.zoom > 1.05) {
      ctx.save(); ctx.globalAlpha = clamp((this.zoom - 1) / 1.2, 0, 1); cover('binoculares'); ctx.restore();
    } else {
      tiled('baranda', this.cam * 1.4, 0, H);
    }
  }
  draw() {
    this.drawWorld();
    // guía de especies
    if (this.correct + this.wrong > 0) {
      roundRect(24, 92, 300, 210, 18, 'rgba(8,32,45,.7)', 'rgba(255,255,255,.6)', 2);
      text('Guía de soplos', 44, 118, 20, C.sand, { align: 'left' });
      SPECIES.forEach((sp, i) => {
        drawCell('soplos', i * 5, 64, 162 + i * 36, 0.17, { anchor: 'bottom' });
        text(sp.name, 98, 148 + i * 36, 18, C.white, { align: 'left' });
        text(sp.hint, 98, 166 + i * 36, 14, C.sand, { align: 'left', weight: 600 });
      });
    }
    // HUD
    roundRect(24, 22, 420, 56, 28, 'rgba(8,32,45,.65)');
    drawImg('i_soplo', 58, 50, 0.32);
    text(`${this.correct} / ${this.goal}`, 92, 52, 30, C.white, { align: 'left' });
    drawTimer(this.time, this.maxTime, 200, 39, 160);
    text(`${this.score}`, W - 180, 50, 30, C.sand, { align: 'right', stroke: 'rgba(0,0,0,.5)', strokeW: 6 });
    hudButtons(this);
    roundButton('', W - 90, H - 90, 54, () => this.toggleZoom(), { icon: 'i_binoculares', fill: this.zoomOn ? 'rgba(242,140,107,.9)' : 'rgba(8,32,45,.7)' });
    tutorDraw(this.tutor);
    drawToasts(1 / 60);
    if (this.modal) this.modal.draw();
  }
}

class IdModal {
  constructor(ch1, s) {
    this.c = ch1; this.s = s; this.answer = null;
    this.opts = [0, 1, 2, 3];
    if (ch1.correct + ch1.wrong === 0) tutorSay(ch1.tutor, 'Mira la forma del soplo: alto o bajo, recto, ancho o inclinado. Cada especie sopla distinto.', 5);
  }
  update() {}
  choose(i) {
    const c = this.c, ok = i === this.s.sp;
    this.answer = i;
    if (ok) { c.correct++; c.score += 100 + Math.round(this.s.d < 0.4 ? 40 : 0); c.seen.add(i); sfx('good'); }
    else { c.wrong++; sfx('bad'); }
  }
  draw() {
    ctx.fillStyle = 'rgba(8,32,45,.72)'; ctx.fillRect(0, 0, W, H);
    panel(130, 70, 1020, 560);
    // vista ampliada del soplo
    ctx.save(); ctx.beginPath(); ctx.roundRect(170, 110, 420, 420, 22); ctx.clip();
    const g = ctx.createLinearGradient(0, 110, 0, 530); g.addColorStop(0, '#9fd4ec'); g.addColorStop(0.62, '#cfeaf5'); g.addColorStop(0.62, '#1f6f8f'); g.addColorStop(1, '#0e4c6e');
    ctx.fillStyle = g; ctx.fillRect(170, 110, 420, 420);
    drawCell('soplos', this.s.sp * 5 + 1, 380, 390, 1.35, { anchor: 'bottom' });
    ctx.restore();
    roundRect(170, 110, 420, 420, 22, null, C.white, 4);
    text('Visto con binoculares', 380, 560, 20, C.sand, { weight: 600 });
    if (this.answer == null) {
      text('¿Qué ballena es?', 870, 132, 44, C.white);
      text('Fíjate en la altura y la forma del soplo', 870, 172, 20, C.sand, { weight: 600 });
      this.opts.forEach((i, k) => button(SPECIES[i].name, 650, 210 + k * 90, 440, 68, () => this.choose(i), { size: 30, color: 'rgba(42,157,181,.95)', key: 'Digit' + (k + 1) }));
    } else {
      const ok = this.answer === this.s.sp, sp = SPECIES[this.s.sp];
      text(ok ? '¡Correcto!' : 'No era esa', 870, 150, 50, ok ? C.good : C.coral);
      text(sp.name, 870, 220, 40, C.white);
      paragraph(`Se reconoce por su ${sp.hint}.` + (ok ? '' : ` Elegiste ${SPECIES[this.answer].name.toLowerCase()}.`) +
        (this.s.sp === 0 ? ' Es la misma especie que la protagonista de este juego.' : ''), 650, 270, 440, 26, C.cream);
      button('Seguir mirando', 700, 470, 340, 66, () => { this.c.modal = null; }, { key: 'Enter' });
    }
  }
}

// Foto-identificación: encontrar la aleta igual en el catálogo.
class FinModal {
  constructor(ch1) {
    this.c = ch1;
    this.target = (Math.random() * 12) | 0;
    const others = shuffle([...Array(12).keys()].filter((i) => i !== this.target)).slice(0, 3);
    this.opts = shuffle([this.target, ...others]);
    this.answer = null; this.tries = 0;
  }
  update() {}
  choose(i) {
    this.tries++;
    if (i === this.target) { this.answer = i; this.c.score += this.tries === 1 ? 200 : 80; sfx('camera'); sfx('great'); }
    else { sfx('bad'); this.flash = 1; this.c.wrong++; this.bad = i; }
  }
  draw() {
    ctx.fillStyle = 'rgba(8,32,45,.8)'; ctx.fillRect(0, 0, W, H);
    panel(80, 50, 1120, 620);
    text('Foto-identificación', 640, 100, 46, C.sand);
    paragraph('Fotografiaste la aleta dorsal de una ballena fin. Cada aleta tiene marcas propias. ¿Cuál del catálogo es la misma ballena?', 140, 132, 1000, 25, C.white, { align: 'left' });
    roundRect(130, 230, 300, 300, 22, '#cfe6ee', C.white, 4);
    drawCell('aletas', this.target, 280, 470, 1.05, { anchor: 'bottom' });
    text('Tu foto', 280, 560, 24, C.white);
    this.opts.forEach((i, k) => {
      const x = 480 + (k % 2) * 330, y = 220 + Math.floor(k / 2) * 200;
      const sel = this.answer === i, wrong = this.bad === i;
      roundRect(x, y, 300, 180, 18, sel ? '#c6f0d8' : wrong ? '#f6cfc6' : '#eef6f9', sel ? C.good : C.white, 4);
      drawCell('aletas', i, x + 150, y + 176, 0.82, { anchor: 'bottom' });
      if (this.answer == null) nextButtons.push({ x, y, w: 300, h: 180, cb: () => this.choose(i), key: 'Digit' + (k + 1) });
    });
    if (this.answer != null) {
      text('¡Es la misma! Ya la tienes en el catálogo.', 640, 628, 30, C.good);
      button('Seguir', 980, 600, 180, 56, () => { this.c.modal = new NamePick(() => this.c.finish()); }, { key: 'Enter', size: 26 });
    } else if (this.bad != null) text('Fíjate en la forma de la punta y en las muescas del borde.', 640, 628, 26, C.coral, { weight: 600 });
  }
}

// ------------------------------------------------------------ capítulo 2
// Modo Mar: nadar, comer krill con embestidas y subir a respirar.
class Chapter2 {
  constructor() {
    this.ch = CHAPTERS[1]; this.pausable = true;
    this.x = 330; this.y = 380; this.ty = 380;
    this.len = 330;                                  // largo de la ballena en pantalla
    this.swimS = this.len / frameBox('nadar', 0).w;
    this.feedS = this.len / frameBox('alimentarse', 0).w;
    this.energy = 30; this.air = 100; this.hearts = 3;
    this.time = 90; this.maxTime = 90; this.score = 0; this.eaten = 0; this.hits = 0; this.breaths = 0;
    this.speed = 240; this.scroll = 0;
    this.lunge = -1; this.cool = 0; this.inv = 0; this.atSurface = false;
    this.things = []; this.puffs = [];
    this.nFood = 1; this.nHaz = 3.5; this.nUp = 6;
    this.tutor = makeTutor([
      { text: `Ayuda a ${whaleName()} a comer. Muévete arriba y abajo con las flechas o con el dedo.`, dur: 5 },
      { text: 'Cuando tengas krill al frente, mantén Espacio o el botón de la boca para hacer una embestida.', dur: 6 },
      { text: 'Las ballenas respiran aire. Cuando el medidor de aire baje, sube a la superficie.', dur: 6 },
    ]);
    this.surfaceY = 175;
    ambient('mar');
  }
  add(kind, y, extra = {}) {
    const base = {
      krill: { img: 'krill', s: 0.55, r: 52, food: 9 },
      anchovetas: { img: 'anchovetas', s: 0.5, r: 50, food: 6 },
      red: { img: 'red', s: 0.36, r: 70, haz: true },
      bolsa: { img: 'bolsa', s: 0.36, r: 38, haz: true, wob: 1 },
      botellas: { img: 'botellas', s: 0.36, r: 44, haz: true },
      boya: { img: 'boya', s: 0.62, r: 30, haz: true, line: true },
      surgencia: { img: 'surgencia', s: 0.9, r: 0, deco: true },
    }[kind];
    this.things.push(Object.assign({ kind, x: W + 160, y, t: 0, gone: false }, base, extra));
  }
  update(dt) {
    tutorUpdate(this.tutor, dt);
    this.time -= dt; this.scroll += this.speed * dt;
    // control
    if (keys.ArrowUp || keys.KeyW) this.ty -= 420 * dt;
    if (keys.ArrowDown || keys.KeyS) this.ty += 420 * dt;
    const onFeedBtn = ptr.down && dist(ptr.x, ptr.y, W - 100, H - 100) < 70;
    if (ptr.down && !onFeedBtn) this.ty = ptr.y;
    this.ty = clamp(this.ty, this.surfaceY - 40, 600);
    this.y = lerp(this.y, this.ty, clamp(dt * 5, 0, 1));
    // embestida
    this.cool -= dt;
    const wantFeed = keys.Space || onFeedBtn;
    if (wantFeed && this.lunge < 0 && this.cool <= 0) { this.lunge = 0; this.cool = 1.0; this.energy -= 0.6; noise(0.5, 250, 0.25, 0.8, 500); }
    if (this.lunge >= 0) { this.lunge += dt; if (this.lunge > 0.84) this.lunge = -1; }
    const mouthOpen = this.lunge > 0.12 && this.lunge < 0.62;
    // aire
    const surf = this.y < this.surfaceY;
    if (surf) {
      if (!this.atSurface && this.air < 85) { sfx('breath'); this.breaths++; for (let i = 0; i < 14; i++) this.puffs.push({ x: this.x + this.len * 0.18 + rand(-10, 10), y: 112, vx: rand(-30, 30), vy: rand(-260, -120), t: 0 }); }
      this.air = Math.min(100, this.air + 45 * dt);
    } else this.air -= 6.2 * dt;
    this.atSurface = surf;
    if (this.air <= 0) { this.hurt('¡Sin aire! Sube a respirar a tiempo.'); this.air = 55; this.ty = this.surfaceY - 30; }
    if (this.air < 30 && !surf && !this.airWarn) { this.airWarn = true; tutorSay(this.tutor, '¡Queda poco aire! Sube a la superficie.', 3); }
    if (this.air > 60) this.airWarn = false;
    this.energy = clamp(this.energy - 0.55 * dt, 0, 100);
    this.inv -= dt;
    // aparición de cosas
    this.nFood -= dt; this.nHaz -= dt; this.nUp -= dt;
    if (this.nFood <= 0) { this.add(Math.random() < 0.75 ? 'krill' : 'anchovetas', rand(230, 560)); this.nFood = rand(1.2, 2.1); }
    if (this.nHaz <= 0) {
      const k = pick(['red', 'bolsa', 'botellas', 'boya']);
      this.add(k, k === 'boya' ? 150 : k === 'red' ? rand(300, 520) : rand(220, 580));
      this.nHaz = rand(2.6, 3.8);
      if (!this.hazTold) { this.hazTold = true; tutorSay(this.tutor, 'Cuidado con las redes y la basura: pueden enredar o lastimar a una ballena.', 4, false); }
    }
    if (this.nUp <= 0) {
      this.add('surgencia', 600);
      for (let i = 0; i < 3; i++) this.add('krill', 260 + i * 110, { x: W + 160 + rand(-40, 40) + i * 30 });
      this.nUp = rand(10, 13);
      if (!this.upTold) { this.upTold = true; tutorSay(this.tutor, 'Esa columna verde es una surgencia: agua fría del fondo que trae mucho alimento.', 5); }
    }
    // movimiento y colisiones
    const mx = this.x + this.len * 0.42, my = this.y + 6;
    for (const o of this.things) {
      o.t += dt; o.x -= this.speed * dt * (o.deco ? 1 : o.kind === 'red' ? 0.85 : 1);
      if (o.wob) o.y += Math.sin(o.t * 2.2) * 30 * dt;
      if (o.food && !o.gone && mouthOpen && dist(o.x, o.y, mx, my) < o.r + 60) {
        o.gone = true; this.eaten++;
        this.energy = Math.min(100, this.energy + o.food); this.score += o.kind === 'krill' ? 50 : 30;
        sfx('gulp'); toast(o.kind === 'krill' ? '+ krill' : '+ anchovetas', C.sand, 230);
      }
      if (o.haz && !o.gone && this.inv <= 0) {
        const hy = o.line ? clamp(this.y, o.y, o.y + 300) : o.y;
        if (Math.abs(o.x - (this.x + this.len * 0.05)) < o.r + this.len * 0.36 && Math.abs(hy - this.y) < o.r + 30) {
          o.gone = o.kind !== 'red' ? true : o.gone;
          this.hurt(o.kind === 'red' ? '¡Te enredaste en una red!' : '¡Basura en el agua!');
        }
      }
    }
    this.things = this.things.filter((o) => o.x > -300 && !(o.gone && o.food));
    this.puffs = this.puffs.filter((p) => (p.t += dt) < 1.1);
    for (const p of this.puffs) { p.x += p.vx * dt - this.speed * dt * 0.4; p.y += p.vy * dt; p.vy += 220 * dt; }
    // fin
    if (this.energy >= 100) {
      const stars = this.hearts === 3 ? 3 : this.hearts === 2 ? 2 : 1;
      this.score += Math.round(this.time) * 5 + this.hearts * 100;
      go(new Result(this.ch, true, this.score, stars, [`Bocados de alimento: ${this.eaten}`, `Respiraciones: ${this.breaths}`, `Golpes: ${this.hits}`, `Tiempo sobrante: ${Math.round(this.time)} s`]));
    } else if (this.hearts <= 0) {
      go(new Result(this.ch, false, this.score, 0, ['Esquiva redes y basura,', 'y sube a respirar antes de quedar sin aire.']));
    } else if (this.time <= 0) {
      go(new Result(this.ch, false, this.score, 0, [`Energía alcanzada: ${Math.round(this.energy)} %`, 'Busca las surgencias: ahí hay más krill.']));
    }
  }
  hurt(msg) {
    if (this.inv > 0) return;
    this.hearts--; this.hits++; this.inv = 1.6; this.energy = Math.max(0, this.energy - 8);
    sfx('hurt'); toast(msg, C.coral, 200);
  }
  draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d7f86'); g.addColorStop(0.45, '#0f5a6b'); g.addColorStop(1, '#072a3b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    tiled('sub_lejano', this.scroll * 0.12, 0, H, 0.22);
    tiled('sub_superficie', this.scroll * 0.35, 0, 190);
    // línea de superficie
    ctx.fillStyle = 'rgba(200,240,245,.18)'; ctx.fillRect(0, 0, W, 108);
    for (const o of this.things) if (o.deco) drawImg(o.img, o.x, H - 40, o.s, { anchor: 'bottom', alpha: 0.75 });
    tiled('particulas', this.scroll * 0.6, 0, H, 0.55);
    for (const o of this.things) {
      if (o.deco || (o.gone && o.food)) continue;
      if (o.line) {
        ctx.strokeStyle = 'rgba(60,40,20,.8)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.sin(o.t) * 10, o.y + 320); ctx.stroke();
        drawImg('boya', o.x, o.y - 10, 0.5);
      } else drawImg(o.img, o.x, o.y, o.s, { rot: o.wob ? Math.sin(o.t * 2) * 0.15 : 0 });
    }
    // ballena
    const blink = this.inv > 0 && Math.floor(this.inv * 10) % 2 === 0;
    if (!blink) {
      if (this.lunge >= 0) {
        const f = Math.min(5, Math.floor(this.lunge / 0.14));
        drawCell('alimentarse', f, this.x, this.y, this.feedS);
      } else {
        const f = Math.floor(time * 9) % 8;
        drawCell('nadar', f, this.x, this.y + Math.sin(time * 2) * 4, this.swimS, { rot: clamp((this.ty - this.y) / 600, -0.25, 0.25) });
      }
    }
    for (const p of this.puffs) { ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - p.t / 1.1)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + p.t * 22, 0, Math.PI * 2); ctx.fill(); }
    tiled('sub_fondo', this.scroll * 1.0, H - 150, 150);
    // HUD
    drawImg('barra_energia', 190, 58, 0.5);
    const bx = 190 - 300 * 0.5 + 600 * 0.5 * 0.175, bw = 600 * 0.5 * 0.6;
    ctx.save(); ctx.beginPath(); ctx.roundRect(bx, 52, bw, 22, 11); ctx.clip();
    ctx.fillStyle = '#5b2f3a'; ctx.fillRect(bx, 52, bw, 22);
    ctx.fillStyle = this.energy > 70 ? '#ffb08f' : C.coral; ctx.fillRect(bx, 52, bw * this.energy / 100, 22);
    ctx.restore();
    text(`${Math.round(this.energy)} %`, 360, 64, 24, C.white, { align: 'left', stroke: 'rgba(0,0,0,.5)', strokeW: 5 });
    // medidor de aire
    const ax = 40, ay = 170, ah = 260;
    roundRect(ax, ay, 34, ah, 17, 'rgba(8,32,45,.6)', 'rgba(255,255,255,.85)', 3);
    roundRect(ax + 5, ay + 5 + (ah - 10) * (1 - this.air / 100), 24, (ah - 10) * this.air / 100, 12, this.air < 30 ? C.coral : '#9fe3f5');
    text('AIRE', ax + 17, ay + ah + 22, 18, C.white);
    drawHearts(this.hearts, 3, 640, 42);
    drawTimer(this.time, this.maxTime, 760, 32, 200);
    hudButtons(this);
    roundButton('', W - 100, H - 100, 64, () => {}, { icon: 'i_krill', fill: this.cool > 0 ? 'rgba(8,32,45,.6)' : 'rgba(242,140,107,.9)' });
    tutorDraw(this.tutor);
    drawToasts(1 / 60);
  }
}

// ------------------------------------------------------------ capítulo 3
// Mapa de la bahía: la lancha de patrulla pide a los barcos bajar la velocidad.
class Chapter3 {
  constructor() {
    this.ch = CHAPTERS[2]; this.pausable = true;
    this.mapS = W / IMG.mapa.width;
    this.mask = waterMask();
    this.p = { x: 520, y: 330, vx: 0, vy: 0, a: 0 };
    this.maxV = 200;
    this.ships = []; this.whales = []; this.nShip = 6; this.nWhale = 0.5;
    this.hearts = 3; this.time = 100; this.maxTime = 100; this.score = 0;
    this.photos = 0; this.slowed = 0; this.saved = 0; this.close = 0;
    this.port = { x: 1080, y: 300 };
    this.tutor = makeTutor([
      { text: 'Eres la patrulla de la bahía. Toca el mar o usa las flechas para mover la lancha.', dur: 5 },
      { text: 'Si un barco rápido va hacia una ballena, acércate y tócalo (o presiona Espacio) para pedirle por radio que baje la velocidad.', dur: 7 },
      { text: 'Para fotografiar una ballena, quédate quieto entre el círculo rojo y el verde. No entres rápido al círculo rojo.', dur: 7 },
    ]);
    ambient('bahia');
  }
  isWater(x, y) {
    const m = this.mask; const gx = Math.floor(x / W * m.w), gy = Math.floor(y / H * m.h);
    return gx >= 0 && gy >= 0 && gx < m.w && gy < m.h && m.d[gy * m.w + gx];
  }
  spawnWhale() {
    for (let k = 0; k < 40; k++) {
      const x = rand(280, 1180), y = rand(90, 470);
      if (this.isWater(x, y) && this.isWater(x + 40, y + 40) && this.isWater(x - 40, y - 40) && dist(x, y, this.p.x, this.p.y) > 200) {
        this.whales.push({ x, y, a: rand(0, Math.PI * 2), state: 'up', t: 0, dur: rand(9, 12), photo: false, warn: 0 });
        sfx('spout');
        return;
      }
    }
  }
  spawnShip() {
    const type = pick(['granelero', 'portacontenedores', 'granelero', 'pesquero']);
    const sea = { x: rand(420, 1000), y: -90 };
    const out = Math.random() < 0.5;
    const from = out ? { ...this.port } : sea, to = out ? sea : { ...this.port };
    // ruta que pasa por una ballena si hay alguna: así el peligro es real
    const target = this.whales.find((w) => w.state === 'up');
    const via = target && Math.random() < 0.7 ? { x: target.x + rand(-30, 30), y: target.y + rand(-30, 30) } : null;
    this.ships.push({ type, x: from.x, y: from.y, path: via ? [via, to] : [to], slow: 0, s: type === 'pesquero' ? 0.32 : 0.36, a: 0, warnTold: false });
    sfx('horn');
  }
  update(dt) {
    tutorUpdate(this.tutor, dt);
    this.time -= dt;
    const p = this.p;
    // control de la lancha
    let ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.KeyA) ax -= 1;
    if (keys.ArrowRight || keys.KeyD) ax += 1;
    if (keys.ArrowUp || keys.KeyW) ay -= 1;
    if (keys.ArrowDown || keys.KeyS) ay += 1;
    let tvx = ax * this.maxV, tvy = ay * this.maxV;
    if (ptr.down && !this.overShip(ptr.x, ptr.y) && ptr.y > 90) {
      const d = dist(ptr.x, ptr.y, p.x, p.y);
      const sp = clamp(d / 220, 0, 1) * this.maxV;
      if (d > 8) { tvx = (ptr.x - p.x) / d * sp; tvy = (ptr.y - p.y) / d * sp; }
    }
    p.vx = lerp(p.vx, tvx, clamp(dt * 2.2, 0, 1)); p.vy = lerp(p.vy, tvy, clamp(dt * 2.2, 0, 1));
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    if (this.isWater(nx, ny)) { p.x = nx; p.y = ny; } else { p.vx *= -0.3; p.vy *= -0.3; }
    p.x = clamp(p.x, 20, W - 20); p.y = clamp(p.y, 20, H - 20);
    const spd = Math.hypot(p.vx, p.vy) / this.maxV;
    if (spd > 0.08) p.a = Math.atan2(p.vy, p.vx) + Math.PI / 2;
    this.spd = spd;
    // radio
    if (ptr.tap && !ptr.down) {
      const s = this.overShip(ptr.x, ptr.y);
      if (s) { ptr.tap = false; this.radio(s); }
    }
    if (pressed.Space) {
      const s = this.ships.filter((s) => s.slow <= 0).sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(b.x, b.y, p.x, p.y))[0];
      if (s) this.radio(s);
    }
    // aparición
    this.nShip -= dt; this.nWhale -= dt;
    if (this.nShip <= 0 && this.ships.length < 3) { this.spawnShip(); this.nShip = rand(8, 11); }
    if (this.nWhale <= 0 && this.whales.filter((w) => w.state === 'up').length < 2) { this.spawnWhale(); this.nWhale = rand(5, 8); }
    // barcos
    for (const s of this.ships) {
      s.slow -= dt;
      const tgt = s.path[0], d = dist(s.x, s.y, tgt.x, tgt.y);
      const v = s.slow > 0 ? 24 : 52;
      if (d < 8) s.path.shift();
      else { s.x += (tgt.x - s.x) / d * v * dt; s.y += (tgt.y - s.y) / d * v * dt; s.a = Math.atan2(tgt.y - s.y, tgt.x - s.x) + Math.PI / 2; }
      s.done = !s.path.length;
    }
    this.ships = this.ships.filter((s) => !s.done);
    // ballenas
    for (const w of this.whales) {
      w.t += dt;
      if (w.state === 'up') {
        w.x += Math.cos(w.a - Math.PI / 2) * 10 * dt; w.y += Math.sin(w.a - Math.PI / 2) * 10 * dt;
        if (!this.isWater(w.x, w.y)) w.a += Math.PI;
        for (const s of this.ships) {
          const d = dist(s.x, s.y, w.x, w.y);
          if (d < 300 && s.slow <= 0 && !s.warnTold) { s.warnTold = true; toast('¡Barco rápido cerca de una ballena!', C.coral, 120); sfx('bad'); }
          if (d < 70) {
            if (s.slow > 0) { this.saved++; this.score += 150; toast('La ballena tuvo tiempo de alejarse', C.good, 120); sfx('good'); }
            else { this.hearts--; toast('¡Un barco rápido golpeó a una ballena!', C.coral, 120); sfx('hurt'); }
            w.state = 'down'; w.t = 0; w.dur = 0; w.gone = true;
            break;
          }
        }
        if (w.state !== 'up') continue;
        // la lancha del jugador
        const dp = dist(p.x, p.y, w.x, w.y);
        if (dp < 120 && spd > 0.5) {
          w.warn += dt;
          if (!w.toldFast) { w.toldFast = true; toast('¡Muy rápido cerca de la ballena!', C.coral, 120); sfx('bad'); }
          if (w.warn > 1.6) { this.hearts--; this.close++; toast('La ballena se asustó y se fue', C.coral, 120); sfx('hurt'); w.state = 'down'; w.t = 0; w.dur = rand(3, 4); w.gone = true; continue; }
        }
        if (!w.photo && dp > 110 && dp < 270 && spd < 0.35) {
          w.focus = (w.focus || 0) + dt;
          if (w.focus > 1.5) { w.photo = true; this.photos++; this.score += 120; sfx('camera'); this.flash = 1; toast('¡Foto! Ballena registrada', C.sand, 120); }
        } else w.focus = Math.max(0, (w.focus || 0) - dt);
        if (w.t > w.dur) { w.state = 'down'; w.t = 0; w.dur = rand(4, 6); }
      } else {
        w.x += Math.cos(w.a - Math.PI / 2) * 22 * dt; w.y += Math.sin(w.a - Math.PI / 2) * 22 * dt;
        if (w.t > w.dur) w.dead = true;
      }
    }
    this.whales = this.whales.filter((w) => !w.dead);
    this.flash = Math.max(0, (this.flash || 0) - dt * 3);
    // fin
    if (this.hearts <= 0) go(new Result(this.ch, false, this.score, 0, ['Pide a los barcos que bajen la velocidad', 'antes de que lleguen a la ballena.']));
    else if (this.time <= 0) {
      const stars = this.hearts === 3 && this.photos >= 3 ? 3 : this.hearts >= 2 ? 2 : 1;
      this.score += this.hearts * 100;
      go(new Result(this.ch, true, this.score, stars, [`Barcos que bajaron la velocidad: ${this.slowed}`, `Ballenas que se alejaron a salvo: ${this.saved}`, `Fotos para el catálogo: ${this.photos}`, `Corazones conservados: ${this.hearts} de 3`]));
    }
  }
  overShip(x, y) { return this.ships.find((s) => dist(s.x, s.y, x, y) < 70); }
  radio(s) {
    const d = dist(s.x, s.y, this.p.x, this.p.y);
    if (d > 380) { toast('Acércate más para hablar por radio', C.white, 120); sfx('bad'); return; }
    if (s.slow > 0) return;
    s.slow = 20; this.slowed++; this.score += 60; sfx('radio');
    toast(pick(['Capitán: bajamos a 10 nudos', 'Entendido, reducimos velocidad', 'Recibido, vamos más lento']), C.sand, 120);
  }
  draw() {
    ctx.drawImage(IMG.mapa, 0, 0, W, H);
    // ballenas
    for (const w of this.whales) {
      if (w.state === 'up') {
        ctx.save();
        ctx.setLineDash([10, 8]); ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(229,83,61,.75)'; ctx.beginPath(); ctx.arc(w.x, w.y, 110, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(63,191,127,.55)'; ctx.beginPath(); ctx.arc(w.x, w.y, 270, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        const blow = (w.t % 4) < 1.1;
        const f = blow ? 4 + Math.min(2, Math.floor((w.t % 4) / 0.37)) : Math.floor(w.t * 4) % 4;
        drawCell('ballena_arriba', f, w.x, w.y, 0.36, { rot: w.a });
        if (w.focus > 0) { ctx.strokeStyle = C.sand; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(w.x, w.y, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * w.focus / 1.5); ctx.stroke(); }
      } else drawImg('ballena_sumergida', w.x, w.y, 0.36, { rot: w.a, alpha: clamp(1 - w.t / Math.max(w.dur, 0.1), 0, 1) * 0.8 });
    }
    // barcos
    for (const s of this.ships) {
      const v = s.slow > 0 ? 'lento_estela_corta' : 'rapido_estela_larga';
      drawImg(`${s.type}_${v}`, s.x, s.y, s.s, { rot: s.a, anchor: 'top' });
      const d = dist(s.x, s.y, this.p.x, this.p.y);
      if (s.slow <= 0 && d < 380) {
        roundRect(s.x - 58, s.y - 64, 116, 34, 17, 'rgba(242,140,107,.95)', C.white, 2);
        text('Radio', s.x, s.y - 46, 20, C.white);
      }
    }
    // lancha
    const p = this.p, v = this.spd < 0.15 ? 'detenido' : this.spd < 0.55 ? 'lento_estela_corta' : 'rapido_estela_larga';
    drawImg(`lancha_jugador_${v}`, p.x, p.y, 0.32, { rot: p.a, anchor: 'top' });
    // HUD
    roundRect(20, 18, 520, 60, 30, 'rgba(8,32,45,.7)');
    drawHearts(this.hearts, 3, 60, 48);
    drawImg('i_camara', 230, 48, 0.3); text(`${this.photos}`, 262, 50, 28, C.white, { align: 'left' });
    drawTimer(this.time, this.maxTime, 310, 37, 150);
    drawImg('velocimetro', 120, H - 70, 0.55);
    const na = Math.PI + Math.PI * clamp(this.spd, 0, 1);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = C.ink;
    ctx.beginPath(); ctx.moveTo(120, H - 24); ctx.lineTo(120 + Math.cos(na) * 66, H - 24 + Math.sin(na) * 66); ctx.stroke();
    ctx.restore();
    text(this.spd < 0.15 ? 'Detenido' : this.spd < 0.55 ? 'Lento' : 'Rápido', 120, H - 14, 22, this.spd < 0.55 ? C.white : C.coral, { stroke: 'rgba(0,0,0,.6)', strokeW: 5 });
    text(`${this.score}`, W - 180, 50, 30, C.sand, { align: 'right', stroke: 'rgba(0,0,0,.5)', strokeW: 6 });
    hudButtons(this);
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
    tutorDraw(this.tutor);
    drawToasts(1 / 60);
  }
}

// Máscara de agua del mapa (azul = navegable), calculada una vez.
let WATER = null;
function waterMask() {
  if (WATER) return WATER;
  const w = 160, h = 90, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(IMG.mapa, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2];
    d[i] = b > r + 30 && b > 90 ? 1 : 0;
  }
  return (WATER = { w, h, d });
}

// ------------------------------------------------------------------ pausa
function drawPause() {
  ctx.fillStyle = 'rgba(8,32,45,.75)'; ctx.fillRect(0, 0, W, H);
  panel(440, 170, 400, 380);
  text('Pausa', 640, 230, 52, C.sand);
  button('Seguir', 500, 290, 280, 64, () => { paused = false; }, { key: 'Escape' });
  button('Reiniciar', 500, 375, 280, 64, () => { paused = false; go(scene.ch.make()); }, { color: 'rgba(42,157,181,.95)' });
  button('Menú', 500, 460, 280, 64, () => { paused = false; go(new Title()); }, { color: 'rgba(14,76,110,.95)' });
}

// ------------------------------------------------------------------ bucle
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
function step(dt) {
  time += dt;
  buttons = nextButtons; nextButtons = [];
  if (nextScene) { fade = 1; scene = nextScene; nextScene = null; toasts = []; ptr.tap = false; }
  fade = Math.max(0, fade - dt * 3);
  if (pressed.KeyP && scene && scene.pausable) paused = !paused;
  else if (pressed.Escape && scene && scene.pausable && !paused) { paused = true; pressed.Escape = false; }
  const consumed = handleButtons();
  if (!consumed && scene && scene.update && !paused) scene.update(dt);
  for (const k in pressed) pressed[k] = false;
  if (!ptr.down) ptr.tap = false;
}
function render() {
  ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (scene) scene.draw();
  if (paused) { nextButtons = []; drawPause(); }
  if (fade > 0) { ctx.fillStyle = `rgba(8,32,45,${fade})`; ctx.fillRect(0, 0, W, H); }
}

scene = new Loading();
requestAnimationFrame(frame);
loadAll().then(() => {
  frameBox('nadar', 0); frameBox('alimentarse', 0);
  go(new Title());
}).catch((e) => {
  scene = { draw() { ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H); text('No se pudo cargar el juego', W / 2, H / 2 - 20, 40); text(String(e.message), W / 2, H / 2 + 30, 22, C.sand); } };
});

// Gancho de prueba: avanza la simulación sin depender del reloj.
window.__soplo = {
  step(sec, dt = 1 / 60) { for (let t = 0; t < sec; t += dt) step(dt); render(); },
  go(name, arg) { const m = { title: () => new Title(), c1: () => new Chapter1(), c2: () => new Chapter2(), c3: () => new Chapter3(), intro: () => new Intro(CHAPTERS[(arg || 1) - 1]), end: () => new DemoEnd() }; go(m[name]()); this.step(0.05); },
  get scene() { return scene; },
};
