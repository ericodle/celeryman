// The Cinco desktop: windows full of dancers.
import { DANCERS, EXTRAS, drawDancer, poseFor } from './dancers.js';
import { COLORS } from './parser.js';
import { clock } from './music.js';

export const MAX_ON_STAGE = 8;
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls ?? '', textContent: text ?? '' });

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((n >> s) & 255) * k)).join(',')})`;
}

// Mottled backdrop for the close-ups, painted once per color.
const clouds = {};
function mottle(color) {
  if (clouds[color]) return clouds[color];
  const c = (clouds[color] = el('canvas')); c.width = 440; c.height = 310;
  const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 440, 310);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 440, y = Math.random() * 310, r = 30 + Math.random() * 60;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(90,0,110,.12)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.save(); g.translate(0, y * 0.5); g.scale(1, 0.5); g.fillRect(0, 0, 440, 620); g.restore();
  }
  return c;
}

const PINK = '#ea5fce', GREEN = '#35c552';
const CLOSE_COLORS = [PINK, PINK, GREEN, '#f0a13a', '#5a7cf0'];

export class Stage {
  constructor(desktop) {
    this.desktop = desktop; this.area = desktop.querySelector('#windows');
    this.library = { ...DANCERS }; this.layers = []; this.dimension = false; this.top = 1; this.onClose = () => {};
  }

  // ---- Windows ----

  // style: 'tall' (grey, white inside), 'close' (cream, blue bar), 'panel' (no Close button)
  window({ x, y, w, h, title = '', style = 'tall', onClose }) {
    const win = el('section', `win ${style}`);
    Object.assign(win.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, zIndex: this.top++ });
    const bar = el('header', 'bar');
    bar.append(el('i', 'menu'), el('span', 'name', style === 'close' ? '' : title));
    if (style !== 'panel') {
      const close = el('button', 'close', 'Close'); close.type = 'button';
      close.setAttribute('aria-label', `Close ${title}`);
      close.onclick = () => (onClose ? onClose() : win.remove());
      bar.append(close);
    }
    bar.append(el('i', 'down')); if (style !== 'close') bar.append(el('i', 'up'));
    const body = el('div', 'body');
    win.append(bar); if (style === 'close') win.append(el('div', 'label', title)); if (style === 'tall') win.append(el('div', 'label'));
    win.append(body); if (style === 'close') win.append(el('div', 'foot'));
    this.drag(win, bar);
    this.area.append(win);
    return { win, body };
  }

  drag(win, handle) {
    win.addEventListener('pointerdown', () => { win.style.zIndex = this.top++; });
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const k = this.desktop.getBoundingClientRect().width / 1280;
      const dx = e.clientX / k - win.offsetLeft, dy = e.clientY / k - win.offsetTop;
      let last = [win.offsetLeft, win.offsetTop];
      const move = (m) => {
        const x = m.clientX / k - dx, y = Math.max(-10, m.clientY / k - dy);
        if (Math.hypot(x - last[0], y - last[1]) > 22) { this.trail(win); last = [x, y]; }
        win.style.left = `${x}px`; win.style.top = `${y}px`;
      };
      handle.setPointerCapture(e.pointerId);
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', () => handle.removeEventListener('pointermove', move), { once: true });
    });
  }

  // A dragged window leaves copies of itself behind for a moment.
  trail(win) {
    const ghosts = this.area.getElementsByClassName('ghost');
    if (ghosts.length >= 14) ghosts[0].remove();
    const ghost = win.cloneNode(true);
    ghost.classList.remove('extra'); ghost.classList.add('ghost'); ghost.inert = true;
    const from = win.querySelectorAll('canvas');
    ghost.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(from[i], 0, 0));
    win.before(ghost); // same level, earlier in the page: just beneath the window
    setTimeout(() => ghost.remove(), 450);
  }

  // One picture of a dancer inside a window. kind: full, wide, close or float.
  view(layer, kind, box) {
    const pad = { full: [10, 72], wide: [26, 92], face: [10, 72], close: [46, 132], float: [0, 0] }[kind];
    let parent, win;
    if (kind === 'float') { win = parent = el('div', 'float'); Object.assign(win.style, { left: `${box.x}px`, top: `${box.y}px`, zIndex: this.top++ }); this.area.append(win); this.drag(win, win); }
    else {
      const made = this.window({ ...box, title: kind === 'full' ? layer.def.title ?? layer.def.name : layer.def.name, style: kind === 'close' ? 'close' : 'tall', onClose: () => this.closed(layer) });
      win = made.win; parent = made.body;
    }
    const c = el('canvas'); c.width = Math.max(20, box.w - pad[0]); c.height = Math.max(20, box.h - pad[1]);
    parent.append(c);
    const v = { kind, win, c, g: c.getContext('2d'), color: box.color ?? layer.color };
    layer.views.push(v);
    return v;
  }

  closed(layer) { this.drop(layer); this.layers = this.layers.filter((l) => l !== layer); this.onClose(); }
  drop(layer) { layer.timers.forEach(clearTimeout); layer.timers = []; layer.views.forEach((v) => v.win.remove()); layer.views = []; }

  // Lays out a dancer's windows the way the sketch does for each situation.
  arrange(layer) {
    this.drop(layer);
    const n = this.layers.indexOf(layer), o = (n % 5) * 34;
    const later = (ms, fn) => layer.timers.push(setTimeout(fn, ms));
    const close = (x, y, k, color) => this.view(layer, 'close', { x, y, w: 495 * k, h: 440 * k, color });
    if (layer.effect === 'hatwobble') {
      [[640, -20, 1.32], [694, 22, 1.05], [742, 66, 0.8], [780, 112, 0.62]].forEach(([x, y, k], i) => later(i * 260, () => close(x - o, y + o, k)));
    } else if (layer.effect === 'flarhgunnstow') {
      this.view(layer, 'float', { x: 170 + o, y: 60, w: 380, h: 470 });
      [3, 2, 1, 0].forEach((i) => later((3 - i) * 220, () => close(548 + i * 52 + o, 130 + o, 0.62)));
      later(3400, () => {
        layer.views.forEach((v) => v.win.remove()); layer.views = [];
        [0, 1, 2].forEach((i) => this.view(layer, 'full', { x: 60 + i * 390 + o, y: 18 + o, w: 375, h: 675 }));
      });
    } else if (layer.def.windows === 'wide') {
      this.view(layer, 'wide', { x: 555 + o, y: 50 + o / 2, w: 650, h: 570 });
      later(700, () => close(126 + o, 116 + o, 0.68, GREEN));
    } else if (layer.def.windows === 'tayne') {
      this.view(layer, 'full', { x: 575 + o, y: 16 + o / 2, w: 375, h: 675 });
      later(700, () => close(965 + o / 2, 40 + o, 0.6));
      later(1300, () => this.view(layer, 'float', { x: 210 + o, y: 60 + o, w: 290, h: 400 }));
    } else {
      this.view(layer, 'full', { x: 688 + o, y: 17 + o / 2, w: 375, h: 675 });
      later(900, () => close(168 + o, 82 + o, 1));
    }
  }

  layer(id, def, offset = 0) {
    const layer = { id, def: { ...def }, moves: new Set(def.moves ?? []), smile: false, scale: 1, offset, effect: null, views: [], timers: [], color: def.close ?? PINK };
    this.layers.push(layer);
    return layer;
  }

  // The end of the sketch: windows pile up, faster and faster. Resolves when done.
  async finale() {
    this.clear(); this.dimension = true;
    const pace = 0.5; // lower is faster
    let due = performance.now(); // waits count from a schedule, so slow drawing doesn't add up
    const wait = (ms) => { due += ms * pace; return new Promise((r) => setTimeout(r, Math.max(0, due - performance.now()))); };
    const [mozza, spike] = ['mozzarell', 'spike'].map((id) => Object.assign(this.layer(id, EXTRAS[id]), { smile: true }));
    const old = Object.entries(DANCERS).map(([id, def], i) => this.layer(id, def, i * 0.5));
    for (const left of [10, 620]) for (let i = 0; i < 7; i++) {
      this.view(mozza, 'full', { x: left + i * 44, y: -14 + i * 24, w: 320, h: 560 }); await wait(105);
    }
    this.view(mozza, 'wide', { x: 330, y: 90, w: 640, h: 480 }); await wait(420);
    // Big faces, with a column of small ones down the left
    const faces = [[240, 120, 760, 500], [820, -30, 520, 360], [-60, 330, 560, 400], [760, 350, 560, 400], [40, 40, 340, 230], [40, 250, 340, 230], [40, 460, 340, 230], [430, 200, 620, 430]];
    for (const [layer, pause] of [[spike, 130], [mozza, 95]]) for (const [x, y, w, h] of faces) {
      this.view(layer, 'face', { x: x + (layer === mozza ? 36 : 0), y: y + (layer === mozza ? 26 : 0), w, h }); await wait(pause);
    }
    const cast = [...old, mozza, spike];
    for (let i = 0; i < 34; i++) {
      const big = i % 3 === 0, w = big ? 495 : 337, h = big ? 440 : 299;
      this.view(cast[i % cast.length], i % 4 === 1 ? 'face' : 'close', { x: Math.random() * (1380 - w) - 50, y: Math.random() * (780 - h) - 40, w, h });
      await wait(75 - i * 1.6);
    }
    await wait(700);
  }

  // ---- What the commands do ----

  add(id, count = 1) {
    const n = Math.max(0, Math.min(count, MAX_ON_STAGE - this.layers.length));
    for (let i = 0; i < n; i++) {
      this.arrange(this.layer(id, this.library[id], i * 0.25));
    }
    return n;
  }
  remove(id) { const gone = this.of(id); gone.forEach((l) => this.drop(l)); this.layers = this.layers.filter((l) => l.id !== id); return gone.length > 0; }
  clear() { this.area.querySelectorAll('.extra').forEach((w) => w.remove()); this.layers.forEach((l) => this.drop(l)); this.layers = []; }
  of(id) { return this.layers.filter((l) => l.id === id); }
  recolor(layer, color) { layer.def.suit = COLORS[color]; layer.def.cuff = COLORS[color]; layer.def.dark = shade(COLORS[color], 0.5); }
  move(layer, move, on) {
    on ? layer.moves.add(move) : layer.moves.delete(move);
    const special = ['hatwobble', 'flarhgunnstow'];
    if (!special.includes(move)) return;
    layer.effect = on ? move : special.find((m) => layer.moves.has(m)) ?? null;
    this.arrange(layer);
  }

  // 4d3d3d3: the pictures flash white and the dancing gets serious.
  engage(on) { this.dimension = on; this.flash = performance.now(); }

  // ---- Drawing ----

  figure(g, layer, beat, energy) {
    const pose = poseFor(layer.def, layer.moves, beat + layer.offset, layer.smile, energy);
    if (layer.def.video) this.footage(g, layer.def.video, pose);
    else drawDancer(g, layer.def, pose, beat);
    return pose;
  }

  // Footage already dances, so only the added moves are applied to it.
  footage(g, video, pose) {
    if (!video.videoWidth) return;
    video.playbackRate = Math.min(4, (clock.bpm / 117) * (this.dimension ? 1.35 : 1));
    if (clock.frozen !== video.paused) clock.frozen ? video.pause() : video.play().catch(() => {});
    const h = 430, w = (h * video.videoWidth) / video.videoHeight;
    g.translate(0, -pose.jump); g.rotate(pose.roll); g.scale(pose.turn || 0.01, 1);
    g.drawImage(video, -w / 2, -h, w, h);
  }

  // The close-up camera follows the shoulders; the others stand back.
  picture(g, kind, w, h, layer, beat, energy, color = PINK) {
    if (kind === 'close') g.drawImage(mottle(color), 0, 0, w, h);
    else if (kind === 'face') { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); }
    else if (kind === 'wide') { const f = g.createLinearGradient(0, h, w, 0); f.addColorStop(0, '#fff3a0'); f.addColorStop(0.6, '#fdf6c4'); f.addColorStop(1, '#c9f3ea'); g.fillStyle = f; g.fillRect(0, 0, w, h); }
    else if (kind === 'full') { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); }
    else g.clearRect(0, 0, w, h);
    g.save();
    if (kind === 'close' || kind === 'face') { const k = (h / 310) * 1.55 * layer.scale, p = poseFor(layer.def, layer.moves, beat + layer.offset, layer.smile, energy);
      g.translate(w / 2 - (p.hipX + Math.sin(p.lean) * 90) * k * 0.7, h * 0.8 + (296 - p.hipY * 0.85 + p.jump * 0.7 - p.bow * 60) * k); g.scale(k, k); }
    else { const k = Math.min(w / 264, h / 490) * layer.scale; g.translate(w / 2, h - 20 * k); g.scale(k, k); }
    this.figure(g, layer, beat, energy);
    g.restore();
  }

  frame() {
    const beat = clock.beat(), energy = this.dimension ? 1 : 0.35;
    const white = Math.max(0, 1 - (performance.now() - (this.flash ?? -1e4)) / 650);
    for (const layer of this.layers) {
      const drawn = new Map(); // identical pictures are drawn once and copied
      for (const v of layer.views) {
        const { g, c } = v, key = [v.kind, c.width, c.height, v.color].join();
        const twin = drawn.get(key);
        if (twin) { g.clearRect(0, 0, c.width, c.height); g.drawImage(twin, 0, 0); continue; }
        drawn.set(key, c);
        this.picture(g, v.kind, c.width, c.height, layer, beat, energy, v.color);
        if (white && v.kind !== 'float') { g.fillStyle = `rgba(255,255,255,${white})`; g.fillRect(0, 0, c.width, c.height); }
      }
    }
  }

  // A sheet of printer paper. Works for dancers who are not on screen, too.
  printout(id, smile) {
    const on = this.of(id)[0];
    const c = el('canvas'); c.width = 850; c.height = 1100;
    const g = c.getContext('2d'); g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, 850, 1100);
    const layer = { def: on?.def ?? this.library[id], moves: new Set(), smile: smile || on?.smile, offset: 0, scale: 1 };
    const p = el('canvas'); p.width = 730; p.height = 800;
    this.picture(p.getContext('2d'), 'close', 730, 800, { ...layer, scale: 0.62 }, on ? clock.beat() : 0.25, 0.35, '#e8e8e8');
    g.drawImage(p, 60, 80);
    g.fillStyle = '#222'; g.textAlign = 'center'; g.font = '700 44px Arial, sans-serif';
    g.fillText(layer.def.name.toUpperCase(), 425, 960);
    g.font = '22px Arial, sans-serif';
    g.fillText(`Cinco Identity Generator 2.5   ${new Date().toLocaleDateString('en-US')}`, 425, 1004);
    return c;
  }
}

export { CLOSE_COLORS };
