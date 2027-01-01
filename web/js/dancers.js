// Cartoon dancers: a posable figure, costumes, and moves that can be combined.
// Units: floor at y=0, up is negative, a dancer is about 400 units tall.

const { sin, cos, abs, PI, sign, floor, atan2, acos, min, max, hypot } = Math;
const TAU = PI * 2;

// ---- Moves: each edits a pose. b is the beat count, so they stay in time. ----

const rest = () => ({
  hipX: 0, hipY: 0, lean: 0, head: 0, jump: 0, turn: 1, roll: 0,
  // arm angles: [shoulder, elbow]; 0 hangs down, positive swings outward/up
  left: [0.35, 0.3], right: [0.35, 0.3],
  footL: { x: -34, y: 0 }, footR: { x: 34, y: 0 },
  // bow: folding toward the viewer, 0 to 1. splay: how far bent knees point outward.
  bow: 0, splay: 0.55, hatRoll: 0, hatLift: 0, smile: 0.35,
});

const step = (x) => (x - floor(x) < 0.5 ? -1 : 1);
// Moves quickly between -1 and 1 and holds: reads as dancing, not swaying.
const snap = (x) => Math.tanh(sin(x) * 2.6);

// e is energy: near 0.35 a dancer is going through the motions, at 1 (4d3d3d3)
// they are flinging themselves about.
export const BASES = {
  suit(p, b, e) {
    const s = snap(b * PI);
    if (e > 0.7) { // one arm flung high, the other low, swapping each beat
      p.hipX = s * 34; p.hipY = 8 + abs(cos(b * PI)) * 26; p.lean = -s * 0.24; p.head = s * 0.2;
      p.left = [1.5 + s * 0.95, 0.5 + s * 0.3]; p.right = [1.5 - s * 0.95, 0.5 - s * 0.3];
      p.footL = { x: -50, y: -max(0, s) * 34 }; p.footR = { x: 50, y: -max(0, -s) * 34 }; p.smile = 1;
    } else { // deadpan, hands on hips, weight rolling from one leg to the other
      const t = sin(b * PI);
      p.hipX = t * 15; p.hipY = 5 + abs(t) * 4; p.lean = -t * 0.09; p.head = t * 0.07; p.smile = -0.5; p.splay = 0.3;
      p.left = [0.74 + t * 0.06, -1.52]; p.right = [0.74 - t * 0.06, -1.52];
      p.footL = { x: -27, y: -max(0, t) * 5 }; p.footR = { x: 27, y: -max(0, -t) * 5 };
    }
  },
  lurch(p, b, e) { // legs planted wide, folding forward and throwing the head back up
    const s = snap((b * PI) / 2), fold = (1 - cos(b * PI * (e > 0.7 ? 2 : 1))) / 2;
    p.footL.x = -76; p.footR.x = 76;
    p.hipX = s * (8 + 12 * e); p.hipY = 14 + fold * 10;
    p.bow = fold * (0.9 + 0.1 * e); p.lean = s * (0.06 + 0.12 * e); p.head = s * (0.1 + 0.16 * e);
    const out = (1 - fold) * e;
    p.left = [0.3 + out * 1.1 + fold * 0.25, -0.5 - fold * 0.5]; p.right = [0.3 + out * 1.1 + fold * 0.25, -0.5 - fold * 0.5];
  },
  smooth(p, b, e) { // a deep squat, hands pressing down between the thighs
    const s = snap(b * PI), sink = (1 - cos(b * TAU)) / 2;
    p.hipX = s * (8 + 14 * e); p.hipY = 24 + sink * (26 + 26 * e); p.splay = 0.95;
    p.lean = -s * (0.04 + 0.1 * e); p.head = -s * 0.1;
    const press = (k) => [0.08 + k * 0.2 + e * max(0, k) * 0.5, -0.38 + k * 0.12];
    p.left = press(s); p.right = press(-s);
    const wide = 58 + 14 * e;
    p.footL = { x: -wide, y: -max(0, s) * 12 * e }; p.footR = { x: wide, y: -max(0, -s) * 12 * e };
  },
  swing(p, b, e) { // a wide stance, each arm in turn sweeping across the front
    const s = sin(b * PI);
    p.hipX = s * (12 + 14 * e); p.hipY = 34 + abs(s) * (8 + 14 * e); p.splay = 0.85;
    p.lean = s * (0.07 + 0.1 * e); p.head = -s * 0.08; p.smile = 0.8;
    p.left = [0.35 - s * (0.7 + 0.4 * e), -0.2]; p.right = [0.35 + s * (0.7 + 0.4 * e), -0.2];
    p.footL = { x: -76, y: 0 }; p.footR = { x: 76, y: 0 };
  },
  shuffle(p, b, e) {
    const s = snap(b * PI);
    p.hipX = s * (18 + 22 * e); p.hipY = 14 + abs(cos(b * PI)) * (6 + 20 * e); p.lean = s * (0.06 + 0.14 * e);
    p.left = [0.7 + s * (0.3 + 0.8 * e), 1.4]; p.right = [0.7 - s * (0.3 + 0.8 * e), 1.4];
    p.footL = { x: -34 + s * 16, y: -max(0, s) * 14 }; p.footR = { x: 34 + s * 16, y: -max(0, -s) * 14 };
  },
};

export const MOVES = {
  hatwobble(p, b) {
    p.hatRoll = sin(b * TAU * 2) * 0.42; p.hatLift = 10 + abs(sin(b * TAU)) * 14;
    p.head += sin(b * TAU * 2 + 0.6) * 0.1;
    p.right = [2.35 + sin(b * TAU * 2) * 0.06, 1.35];
  },
  flarhgunnstow(p, b) {
    // Side kicks off the heel, arms held out and flapping from the elbow.
    const s = snap(b * PI), flap = b * TAU;
    p.left = [1.55 + sin(flap) * 0.22, 0.35 + sin(flap) * 1.1]; p.right = [1.55 + sin(flap + 0.6) * 0.22, 0.35 + sin(flap + 0.6) * 1.1];
    p.hipX = s * 20; p.hipY = 12 + abs(cos(b * PI)) * 12; p.jump += abs(cos(b * PI)) * 16; p.bow = 0; p.splay = 0.7;
    p.lean = s * 0.1; p.head = -s * 0.12; p.smile = 1;
    const kick = (k) => ({ x: 24 + max(0, k) * 66, y: -max(0, k) * 16, tilt: max(0, k) * 0.6 });
    const l = kick(s), r = kick(-s);
    p.footL = { ...l, x: -l.x }; p.footR = r;
  },
  spin(p, b) { p.turn *= cos(b * PI) || 0.01; },
  robot(p, b) {
    const q = floor(b * 2) % 4;
    p.hipX = [0, 12, 0, -12][q]; p.hipY = 6; p.lean = p.bow = 0; p.head = [0, 0.3, 0, -0.3][q];
    p.left = [[1.5, 1.5], [1.5, -1.5], [1.5, 0], [1.5, 1.5]][q];
    p.right = [[1.5, -1.5], [1.5, 1.5], [1.5, 1.5], [1.5, 0]][q];
  },
  sprinkler(p, b) {
    p.bow = 0; p.left = [2.2, 1.55]; p.right = [1.55 + sin(b * TAU * 2) * 0.1, 0];
    p.turn *= (b / 4) % 1 < 0.5 ? 1 : -1; p.lean += 0.08;
  },
  twist(p, b) {
    const s = sin(b * PI);
    p.hipX = -s * 24; p.hipY = 30 + abs(s) * 16; p.lean = s * 0.24;
    p.left = [0.8 + s * 0.6, 1.2]; p.right = [0.8 - s * 0.6, 1.2];
    p.footL.x = -30 + s * 10; p.footR.x = 30 + s * 10;
  },
  slide(p, b) {
    const s = sin((b * PI) / 4);
    p.hipX += s * 70; p.footL.x += s * 70 + sin(b * PI) * 26; p.footR.x += s * 70 - sin(b * PI) * 26;
    p.lean += 0.12 * sign(cos((b * PI) / 4));
  },
};

// ---- Costumes ----

const HE = { skin: '#e6b48e', hair: '#2e1d16' };
export const DANCERS = {
  celeryman: {
    ...HE, name: 'Celery Man', title: 'CINCO ID', base: 'suit', hat: 'none', torso: 'suit', width: 1, coat: true,
    suit: '#6f7177', dark: '#4d4f56', trim: '#f2f2f0', cuff: '#6f7177', shoe: '#33302f', rolled: true, baggy: true, windows: 'classic',
  },
  oyster: {
    ...HE, name: 'OYSTER', base: 'lurch', hat: 'beanie', torso: 'hoodie', width: 1.06, collar: true,
    suit: '#d21f26', dark: '#1d1a1c', trim: '#f3f0ec', cuff: '#d21f26', shoe: '#141214', rolled: true, windows: 'wide',
  },
  tayne: {
    ...HE, name: 'Tayne', base: 'smooth', hat: 'fedora', torso: 'baroque', width: 0.98, shades: true,
    suit: '#c98412', dark: '#1a1718', trim: '#1a1718', cuff: '#c98412', shoe: '#1a1718', windows: 'tayne',
  },
};

// Seen only in the closing flourish.
export const EXTRAS = {
  mozzarell: {
    ...HE, name: 'MOZZA-RELL', title: 'CINCO ID', base: 'swing', hat: 'cap', torso: 'tank', width: 1.04,
    suit: '#f3e6cf', dark: HE.skin, trim: '#e2532b', sleeve: HE.skin, cuff: HE.skin, shoe: '#f1f1ee', shorts: '#2f6fae',
  },
  spike: {
    ...HE, name: 'CINCO ID', base: 'suit', hat: 'spikes', torso: 'plain', width: 1, collar: true,
    suit: '#262428', dark: '#1d1a1c', trim: '#262428', cuff: '#262428', shoe: '#141214',
  },
};

// The picture that never finishes loading: Tayne without his shirt, cut off at
// the waist. Nothing below that line is part of the image.
export function unfinishedPortrait(width, height) {
  const c = document.createElement('canvas'), scale = height / 473, floor = height - 20;
  const waist = Math.round(floor - 198 * scale);
  c.width = width; c.height = waist; // the canvas itself ends here
  const g = c.getContext('2d');
  g.fillStyle = '#ececec'; g.fillRect(0, 0, width, waist);
  g.translate(width / 2, floor); g.scale(scale, scale);
  const def = { ...DANCERS.tayne, torso: 'bare', suit: HE.skin, cuff: HE.skin };
  drawDancer(g, def, { ...rest(), head: -0.1, smile: 0.6, left: [0.8, -1.75], right: [0.8, -1.75] }, 0);
  return c;
}

const pick = (list) => list[floor(Math.random() * list.length)];

export function inventDancer(taken) {
  const heads = ['Glor', 'Brun', 'Dav', 'Plim', 'Vors', 'Chan', 'Gren', 'Spol', 'Trev', 'Marn'];
  const middles = ['', '', 'a', 'o', 'is', 'ul'];
  const tails = ['dle', 'vane', 'bert', 'sko', 'ton', 'wick', 'mond', 'drell'];
  const palette = pick([
    ['#e2572b', '#8f2f14', '#ffe3a3'], ['#2a7fc6', '#174a7a', '#f7f2da'], ['#e8b91f', '#94700a', '#3a2a55'],
    ['#7a4fc9', '#472a80', '#a8f0d0'], ['#1fa58c', '#0d6152', '#ffd0dc'], ['#d9486e', '#8a2340', '#d7f26a'],
  ]);
  let name;
  do name = pick(heads) + pick(middles) + pick(tails); while (taken.includes(name));
  return {
    name, base: pick(Object.keys(BASES)), hat: pick(['top', 'cone', 'propeller', 'cowboy', 'fedora', 'bandana', 'none']),
    torso: pick(['ribs', 'sequins', 'tie', 'hoodie', 'baroque']), shades: Math.random() < 0.35, windows: pick(['classic', 'wide', 'tayne']), width: 0.86 + Math.random() * 0.36,
    suit: palette[0], dark: palette[1], trim: palette[2], shoe: pick(['#17131c', '#f4f2ea', '#8f2f14']),
    skin: pick(['#f0c4a0', '#e2a57c', '#c98d63', '#99623d', '#6e432a']),
    hair: pick(['#1f1a1c', '#5b3520', '#b3702c', '#d9d4c7']),
    moves: [pick(['spin', 'robot', 'sprinkler', 'twist', 'slide'])],
  };
}

export function poseFor(def, moves, beat, smile, energy = 0.35) {
  const p = rest();
  (BASES[def.base] ?? BASES.shuffle)(p, beat, energy);
  for (const m of moves) MOVES[m]?.(p, beat);
  if (smile) p.smile = 1;
  return p;
}

// ---- Drawing ----

const INK = '#1b1420';

function joint(ax, ay, bx, by, l1, l2, bend) {
  const d = max(1, min(l1 + l2 - 0.5, hypot(bx - ax, by - ay)));
  const a = atan2(by - ay, bx - ax) + bend * acos(min(1, max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return [ax + cos(a) * l1, ay + sin(a) * l1];
}

function limb(g, points, width, color) {
  for (const [w, c] of [[width + 9, INK], [width, color]]) {
    g.beginPath();
    g.moveTo(...points[0]);
    for (const q of points.slice(1)) g.lineTo(...q);
    g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round';
    g.stroke();
  }
}

// Tapered limbs and body parts that share one outline, so joints have no seams.
// Each part is [points, widths], or a function that traces a closed path.
function fused(g, parts, color) {
  for (const [grow, c] of [[4.5, INK], [0, color]]) {
    g.fillStyle = g.strokeStyle = c; g.lineJoin = 'round'; g.lineWidth = grow * 2;
    for (const part of parts) {
      if (typeof part === 'function') { g.beginPath(); part(g); g.fill(); if (grow) g.stroke(); continue; }
      const [points, widths] = part;
      points.forEach(([x, y], i) => {
        const r = widths[i] / 2 + grow;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        if (!i) return;
        const [u, v] = points[i - 1], q = widths[i - 1] / 2 + grow, n = hypot(x - u, y - v) || 1, nx = (v - y) / n, ny = (x - u) / n;
        g.beginPath(); g.moveTo(u + nx * q, v + ny * q); g.lineTo(x + nx * r, y + ny * r); g.lineTo(x - nx * r, y - ny * r); g.lineTo(u - nx * q, v - ny * q); g.fill();
      });
    }
  }
}
const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function drawShoe(g, d, foot, side) {
  g.save(); g.translate(foot.x, foot.y); g.scale(side, 1); g.rotate(-(foot.tilt ?? -min(0.35, -foot.y / 60)));
  shape(g, d.shoe, () => { g.moveTo(-14, 0); g.lineTo(-13, -22); g.lineTo(11, -22); g.quadraticCurveTo(17, -13, 34, -9); g.quadraticCurveTo(41, -5, 37, 0); g.closePath(); });
  g.restore();
}

// A hand at the wrist, pointing along the forearm, thumb toward the body.
function drawHand(g, d, [x, y], angle, side) {
  g.save(); g.translate(x, y); g.rotate(-side * angle); g.scale(side, 1);
  limb(g, [[-6, 6], [-13, 15]], 7, d.skin);
  shape(g, d.skin, () => { g.moveTo(-9, -6); g.quadraticCurveTo(-13, 12, -9, 22); g.quadraticCurveTo(0, 31, 9, 22); g.quadraticCurveTo(13, 10, 9, -6); g.closePath(); }, 4);
  shape(g, null, () => { g.moveTo(-2, 16); g.lineTo(-2, 25); g.moveTo(4, 16); g.lineTo(4, 24); }, 2);
  g.restore();
}

function shape(g, fill, draw, width = 4.5) {
  g.beginPath(); draw(g);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (width) { g.lineWidth = width; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); }
}

const HATS = {
  top(g, d) {
    shape(g, d.dark, () => { g.moveTo(-26, 0); g.lineTo(-31, -58); g.quadraticCurveTo(0, -68, 31, -58); g.lineTo(26, 0); g.closePath(); });
    shape(g, d.trim, () => g.rect(-27, -16, 54, 13), 3);
    shape(g, d.dark, () => g.ellipse(0, 0, 48, 9, 0, 0, TAU));
  },
  none() {},
  cap(g, d) {
    shape(g, d.trim, () => { g.moveTo(-38, 14); g.bezierCurveTo(-42, -40, 42, -40, 38, 14); g.closePath(); });
    shape(g, d.trim, () => { g.moveTo(-34, 10); g.quadraticCurveTo(0, 0, 34, 10); g.quadraticCurveTo(44, 26, 30, 25); g.quadraticCurveTo(0, 14, -30, 25); g.quadraticCurveTo(-44, 26, -34, 10); });
  },
  beanie(g, d) {
    shape(g, d.suit, () => { g.moveTo(-39, 18); g.bezierCurveTo(-44, -30, -30, -54, 2, -58); g.bezierCurveTo(30, -54, 44, -30, 39, 18); g.quadraticCurveTo(0, 4, -39, 18); });
    shape(g, d.dark, () => { // flames licking down from the crown
      g.moveTo(-26, -38); g.quadraticCurveTo(-34, -24, -27, -12); g.quadraticCurveTo(-24, -26, -17, -30); g.quadraticCurveTo(-16, -14, -8, -6);
      g.quadraticCurveTo(-7, -24, 1, -30); g.quadraticCurveTo(4, -14, 12, -8); g.quadraticCurveTo(11, -24, 18, -30); g.quadraticCurveTo(25, -24, 28, -12); g.quadraticCurveTo(34, -28, 26, -38);
      g.quadraticCurveTo(16, -54, 2, -55); g.quadraticCurveTo(-16, -54, -26, -38);
    }, 0);
  },
  spikes(g, d) {
    shape(g, d.hair, () => { g.moveTo(-36, 18); for (let i = 0; i < 7; i++) { const x = -36 + i * 12; g.lineTo(x - 2, -8 - 14 * sin((i / 6) * PI)); g.lineTo(x + 7, 2 - 6 * sin((i / 6) * PI)); } g.lineTo(36, 18); g.quadraticCurveTo(0, 2, -36, 18); });
  },
  bandana(g, d) {
    shape(g, d.suit, () => { g.moveTo(-39, 16); g.bezierCurveTo(-44, -42, 44, -42, 39, 16); g.quadraticCurveTo(0, 2, -39, 16); });
    for (const x of [-24, -8, 8, 24]) shape(g, d.dark, () => { g.moveTo(x - 7, 7 + abs(x) / 6); g.quadraticCurveTo(x - 9, -10, x + 1, -20); g.quadraticCurveTo(x, -8, x + 7, 7 + abs(x) / 6); g.closePath(); }, 0);
    shape(g, d.suit, () => { g.moveTo(36, 10); g.lineTo(60, 6); g.lineTo(54, 26); g.closePath(); });
  },
  fedora(g, d) {
    shape(g, d.dark, () => { g.moveTo(-31, 4); g.bezierCurveTo(-34, -44, -20, -50, 0, -38); g.bezierCurveTo(20, -50, 34, -44, 31, 4); g.closePath(); });
    shape(g, '#4a4448', () => g.rect(-31, -9, 62, 9), 2.5);
    shape(g, d.dark, () => { g.moveTo(-64, 8); g.quadraticCurveTo(-34, -6, 0, -1); g.quadraticCurveTo(34, -6, 64, 8); g.quadraticCurveTo(34, 17, 0, 13); g.quadraticCurveTo(-34, 17, -64, 8); });
  },
  cone(g, d) {
    shape(g, d.trim, () => { g.moveTo(-30, 4); g.lineTo(0, -84); g.lineTo(30, 4); g.quadraticCurveTo(0, 14, -30, 4); });
    shape(g, null, () => { g.moveTo(-20, -24); g.lineTo(23, -16); g.moveTo(-11, -52); g.lineTo(13, -46); }, 5);
    shape(g, d.suit, () => g.arc(0, -86, 10, 0, TAU));
  },
  propeller(g, d, b) {
    shape(g, d.trim, () => { g.arc(0, 2, 35, PI, 0); g.closePath(); });
    shape(g, null, () => { g.moveTo(0, -33); g.lineTo(0, -48); }, 5);
    const w = 40 * cos(b * TAU);
    shape(g, d.suit, () => { g.ellipse(-w / 2, -49, abs(w / 2) + 2, 6, 0, 0, TAU); g.ellipse(w / 2, -49, abs(w / 2) + 2, 6, 0, 0, TAU); }, 3);
  },
  cowboy(g, d) {
    shape(g, d.dark, () => { g.moveTo(-28, 0); g.bezierCurveTo(-28, -60, -14, -56, 0, -44); g.bezierCurveTo(14, -56, 28, -60, 28, 0); g.closePath(); });
    shape(g, d.dark, () => { g.moveTo(-66, -14); g.quadraticCurveTo(-40, 14, 0, 9); g.quadraticCurveTo(40, 14, 66, -14); g.quadraticCurveTo(36, -2, 0, -3); g.quadraticCurveTo(-36, -2, -66, -14); });
    shape(g, d.trim, () => g.rect(-27, -13, 54, 8), 2.5);
  },
};

const TORSOS = {
  plain() {},
  bare(g, d) {
    for (const k of [-1, 1]) shape(g, null, () => { g.moveTo(k * 4, -72); g.quadraticCurveTo(k * 24, -62, k * 35, -84); }, 3.5);
    for (const [x, y] of [[-8, -96], [5, -99], [-2, -89], [9, -88], [-11, -84], [1, -80]]) shape(g, null, () => { g.moveTo(x, y); g.quadraticCurveTo(x + 5, y + 2, x + 2, y + 7); g.strokeStyle = d.hair; }, 2);
    shape(g, null, () => { g.moveTo(-17, -124); g.quadraticCurveTo(0, -84, 17, -124); g.strokeStyle = '#f0c030'; }, 4.5);
  },
  tank(g, d) {
    shape(g, d.skin, () => { g.moveTo(-20, -129); g.quadraticCurveTo(0, -78, 20, -129); g.closePath(); }, 4);
    for (const k of [-1, 1]) shape(g, d.skin, () => { g.moveTo(k * 46, -114); g.quadraticCurveTo(k * 27, -100, k * 39, -78); g.closePath(); }, 0);
    shape(g, d.shorts, () => g.rect(-31, -4, 62, 17), 3);
  },
  ribs(g, d) { for (const x of [-26, -9, 9, 26]) line(g, d.dark, x); },
  suit(g, d) {
    shape(g, d.trim, () => { g.moveTo(-22, -126); g.lineTo(-15, 8); g.lineTo(15, 8); g.lineTo(22, -126); g.closePath(); }, 4);
    shape(g, null, () => { g.moveTo(-3, -118); g.lineTo(-5, -62); g.moveTo(3, -118); g.lineTo(5, -62); }, 3);
    shape(g, '#b9bcc4', () => g.arc(0, -114, 5, 0, TAU), 2.5);
    for (const k of [-1, 1]) shape(g, d.dark, () => { g.moveTo(k * 22, -127); g.lineTo(k * 32, -100); g.lineTo(k * 25, -92); g.lineTo(k * 16, -44); g.closePath(); }, 3.5);
    shape(g, INK, () => g.rect(-30, 1, 60, 8), 2);
  },
  hoodie(g, d) {
    shape(g, d.dark, () => { g.moveTo(-24, -126); g.lineTo(-17, 10); g.lineTo(17, 10); g.lineTo(24, -126); g.closePath(); }, 4);
    for (const k of [-1, 1]) shape(g, null, () => { g.moveTo(k * 25, -122); g.lineTo(k * 19, 6); g.strokeStyle = d.trim; }, 3);
    for (const k of [-1, 1]) shape(g, null, () => { g.moveTo(k * 14, -120); g.quadraticCurveTo(k * 17, -96, k * 11, -74); g.strokeStyle = d.trim; }, 4);
  },
  baroque(g, d) {
    g.lineCap = 'round';
    for (const [x, y, q] of [[-27, -104, 0], [24, -98, 2], [-20, -72, 4], [22, -62, 1], [-22, -38, 3], [18, -30, 5], [-14, -10, 1], [20, -4, 4], [1, -46, 2], [36, -108, 5], [-38, -88, 2]]) {
      g.beginPath(); g.arc(x * 0.9, y, 8, q, q + 4.2); g.lineWidth = 6; g.strokeStyle = d.dark; g.stroke();
      g.beginPath(); g.arc(x * 0.9 + 6, y + 9, 3.6, 0, TAU); g.fillStyle = d.dark; g.fill();
    }
    shape(g, d.skin, () => { g.moveTo(-17, -127); g.lineTo(0, -84); g.lineTo(17, -127); g.closePath(); }, 4);
    shape(g, null, () => { g.moveTo(-14, -120); g.quadraticCurveTo(0, -84, 14, -120); g.strokeStyle = '#f0c030'; }, 4);
  },
  sequins(g, d, b) {
    for (let i = 0; i < 34; i++) {
      const x = ((i * 0.618) % 1) * 72 - 36, y = -8 - (i / 34) * 108;
      const on = sin(i * 2.4 + b * PI) > 0.1;
      g.fillStyle = on ? d.trim : d.dark; g.beginPath(); g.arc(x * (0.72 - y / 420), y, on ? 3.6 : 2.4, 0, TAU); g.fill();
    }
    shape(g, '#f7f2e6', () => { g.moveTo(-17, -125); g.lineTo(0, -66); g.lineTo(17, -125); g.closePath(); }, 4);
    shape(g, INK, () => { g.moveTo(0, -116); g.lineTo(-17, -126); g.lineTo(-17, -106); g.closePath(); g.moveTo(0, -116); g.lineTo(17, -126); g.lineTo(17, -106); g.closePath(); }, 3);
  },
  tie(g, d) {
    shape(g, '#f7f2e6', () => { g.moveTo(-22, -125); g.lineTo(0, -48); g.lineTo(22, -125); g.closePath(); }, 4);
    shape(g, d.trim, () => { g.moveTo(-7, -120); g.lineTo(7, -120); g.lineTo(11, -56); g.lineTo(0, -42); g.lineTo(-11, -56); g.closePath(); }, 3.5);
  },
};
function line(g, color, x) {
  g.beginPath(); g.moveTo(x * 0.8, -6); g.quadraticCurveTo(x * 1.2, -60, x, -120);
  g.lineWidth = 5; g.strokeStyle = color; g.stroke();
}

function drawHead(g, d, p, beat) {
  shape(g, d.skin, () => { g.ellipse(-36, -34, 8, 11, 0, 0, TAU); g.ellipse(36, -34, 8, 11, 0, 0, TAU); });
  shape(g, d.skin, () => { g.moveTo(-35, -48); g.bezierCurveTo(-38, 8, -18, 16, 0, 16); g.bezierCurveTo(18, 16, 38, 8, 35, -48); g.bezierCurveTo(30, -84, -30, -84, -35, -48); });
  shape(g, d.hair, () => { g.moveTo(-37, -36); g.bezierCurveTo(-46, -90, 46, -90, 37, -36); g.bezierCurveTo(32, -58, 12, -60, -8, -56); g.bezierCurveTo(-24, -54, -32, -48, -37, -36); });
  const blink = beat % 7 > 6.8;
  if (d.shades) {
    shape(g, INK, () => { g.moveTo(-34, -42); g.lineTo(34, -42); g.lineTo(30, -23); g.quadraticCurveTo(16, -18, 6, -26); g.lineTo(0, -33); g.lineTo(-6, -26); g.quadraticCurveTo(-16, -18, -30, -23); g.closePath(); });
    shape(g, '#e9e4ea', () => { g.rect(-24, -38, 5, 10); g.rect(12, -38, 5, 10); }, 0);
  } else for (const x of [-14, 14]) {
    if (blink) shape(g, null, () => { g.moveTo(x - 7, -32); g.lineTo(x + 7, -32); }, 4);
    else {
      shape(g, '#fff', () => g.ellipse(x, -33, 8.5, 9.5, 0, 0, TAU), 3);
      g.fillStyle = INK; g.beginPath(); g.arc(x + p.head * 8, -32, 4, 0, TAU); g.fill();
    }
    const lift = p.smile * 5;
    shape(g, null, () => { g.moveTo(x - 10, -47 - lift + (x > 0 ? -3 : 1)); g.quadraticCurveTo(x, -53 - lift, x + 10, -47 - lift + (x > 0 ? 1 : -3)); g.strokeStyle = d.hair; }, 5);
  }
  shape(g, null, () => { g.moveTo(-1, -28); g.quadraticCurveTo(8, -16, -2, -15); }, 3.5);
  if (p.smile > 0.7) {
    shape(g, '#fff', () => { g.moveTo(-20, -8); g.quadraticCurveTo(0, -3, 20, -8); g.quadraticCurveTo(14, 11, 0, 11); g.quadraticCurveTo(-14, 11, -20, -8); }, 3.5);
    shape(g, null, () => { for (const x of [-9, 0, 9]) { g.moveTo(x, -5); g.lineTo(x * 0.9, 8); } }, 1.5);
  } else shape(g, null, () => { g.moveTo(-12, -4); g.quadraticCurveTo(2, 2 + p.smile * 12, 14, -7); }, 4);
}

// Draws a dancer with feet at the origin.
export function drawDancer(g, d, p, beat) {
  g.save();
  g.translate(0, -p.jump); g.rotate(p.roll); g.scale(abs(p.turn) < 0.06 ? 0.06 * (sign(p.turn) || 1) : p.turn, 1);

  const hip = [p.hipX, -184 + p.hipY], w = d.width;
  const tip = p.lean * 0.4, at = (x, y) => [hip[0] + x * cos(tip) - y * sin(tip), hip[1] + x * sin(tip) + y * cos(tip)];
  const squash = 1 - 0.5 * p.bow; // a body folding toward us looks shorter

  if (d.coat) { // the open jacket hangs behind the legs and swings against the lean
    g.save(); g.translate(...hip); g.rotate(p.lean); const k = -p.lean * 50;
    shape(g, d.suit, () => { g.moveTo(-36 * w, -50); g.lineTo(-50 * w + k, 50); g.quadraticCurveTo(k, 60, 50 * w + k, 50); g.lineTo(36 * w, -50); g.closePath(); });
    g.restore();
  }

  // Legs and pelvis are one piece, so the body sits on its hips.
  const LEG = 80, legs = [], thighs = [], folds = [];
  const wide = d.shorts ? [33, 27, 19] : d.baggy ? [39, 34, 28] : [36, 29, 23];
  for (const [side, f] of [[-1, p.footL], [1, p.footR]]) {
    const top = at(side * 17 * w, 6);
    const reach = min(1, (LEG * 2 - 1) / hypot(f.x - top[0], f.y - 24 - top[1])); // never stretch a leg
    const ankle = along(top, [f.x, f.y - 24], reach), foot = { ...f, x: ankle[0], y: ankle[1] + 24 };
    const knee = along(along(top, ankle, 0.5), joint(...top, ...ankle, LEG, LEG, -side), p.splay);
    drawShoe(g, d, foot, side);
    legs.push([[top, knee, ankle], wide.map((x) => x * w)]);
    thighs.push([[top, along(top, knee, 0.62)], [36 * w, 37 * w]]);
    folds.push([along(top, knee, 0.35), knee, along(knee, ankle, 0.7)]);
  }
  const pelvis = () => {
    g.moveTo(...at(-30 * w, -6)); g.quadraticCurveTo(...at(-35 * w, -2), ...at(-35 * w, 8)); g.lineTo(...at(-12 * w, 25));
    g.lineTo(...at(12 * w, 25)); g.lineTo(...at(35 * w, 8)); g.quadraticCurveTo(...at(35 * w, -2), ...at(30 * w, -6)); g.closePath();
  };
  if (d.shorts) { fused(g, legs, d.dark); fused(g, [pelvis, ...thighs], d.shorts); }
  else {
    fused(g, [pelvis, ...legs], d.dark);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.17)'; // light catching the cloth
    for (const [a, b, c] of folds) { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); g.stroke(); }
  }
  shape(g, null, () => { g.moveTo(...at(0, 8)); g.lineTo(...at(0, 24)); }, 3);

  g.save();
  g.translate(...hip); g.rotate(p.lean);
  const hem = d.torso === 'hoodie' ? 14 : 0, body = new Path2D(), Y = (y) => y * squash;
  body.moveTo(-33 * w, hem); body.quadraticCurveTo(-29 * w, Y(-50), -47 * w, Y(-104)); body.quadraticCurveTo(-46 * w, Y(-122), -14 * w, Y(-132));
  body.lineTo(14 * w, Y(-132)); body.quadraticCurveTo(46 * w, Y(-122), 47 * w, Y(-104)); body.quadraticCurveTo(29 * w, Y(-50), 33 * w, hem);
  body.quadraticCurveTo(0, hem + 9, -33 * w, hem); body.closePath();
  g.fillStyle = d.suit; g.fill(body);
  g.save(); g.clip(body); g.scale(w, squash); (TORSOS[d.torso] ?? TORSOS.plain)(g, d, beat); g.restore();
  g.lineWidth = 4.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(body);

  const neck = Y(-132), chin = neck - 24 * (1 - p.bow * 1.3);
  const head = () => {
    limb(g, [[0, neck + 2], [0, min(neck, chin + 8)]], 20, d.skin);
    if (d.collar) {
      limb(g, [[-11, neck - 4], [11, neck - 4]], 7, '#141214');
      g.fillStyle = '#d9dade'; for (const x of [-12, -4, 4, 12]) { g.beginPath(); g.arc(x, neck - 4, 2.2, 0, TAU); g.fill(); }
    }
    g.save();
    g.translate(0, chin); g.rotate(p.head); g.scale(0.92, 0.92);
    drawHead(g, d, p, beat);
    g.save(); g.translate(0, -62 - p.hatLift); g.rotate(p.hatRoll); (HATS[d.hat] ?? HATS.top)(g, d, beat); g.restore();
    g.restore();
  };
  head();

  const sleeve = d.sleeve ?? d.suit;
  for (const [side, arm] of [[-1, p.left], [1, p.right]]) {
    const s = [side * 41 * w, Y(-108)], a = arm[0], c = arm[0] + arm[1];
    const e = [s[0] + side * sin(a) * 60, s[1] + cos(a) * 60];
    const h = [e[0] + side * sin(c) * 54, e[1] + cos(c) * 54];
    drawHand(g, d, h, c, side);
    if (d.rolled) { // sleeves pushed up past the elbow
      fused(g, [[[e, h], [20, 16]]], d.skin);
      fused(g, [[[s, e, along(e, h, 0.22)], [27, 25, 27]]], sleeve);
    } else {
      fused(g, [[[s, e, h], [27, 23, 18]]], sleeve);
      if (sleeve !== d.skin) {
        const [q, r] = [along(e, h, 0.84), along(e, h, 1.02)];
        g.lineCap = 'butt';
        for (const [u, v, width, color] of [[along(e, h, 0.78), along(e, h, 1.08), 31, INK], [q, r, 22, d.cuff ?? d.trim]]) {
          g.beginPath(); g.moveTo(...u); g.lineTo(...v); g.lineWidth = width; g.strokeStyle = color; g.stroke();
        }
      }
    }
    if (d.torso === 'baroque') for (const [m, n, t, q] of [[s, e, 0.45, 1], [s, e, 0.85, 4], [e, h, 0.45, 2]]) {
      const [x, y] = along(m, n, t); g.beginPath(); g.arc(x, y, 6, q, q + 4.2); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = d.dark; g.stroke();
    }
    // The shoulder runs into the body without an outline between them.
    if (sleeve !== d.suit) continue;
    g.save(); g.clip(body); g.fillStyle = sleeve; g.beginPath(); g.arc(s[0], s[1], 18.5, 0, TAU); g.fill(); g.restore();
  }
  if (p.bow > 0.35) head(); // folded right over, the head is in front of the arms
  g.restore();
  g.restore();
}
