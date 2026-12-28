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
  hatRoll: 0, hatLift: 0, smile: 0.35,
});

const step = (x) => (x - floor(x) < 0.5 ? -1 : 1);
// Moves quickly between -1 and 1 and holds: reads as dancing, not swaying.
const snap = (x) => Math.tanh(sin(x) * 2.6);

// e is energy: near 0.35 a dancer is going through the motions, at 1 (4d3d3d3)
// they are flinging themselves about.
export const BASES = {
  suit(p, b, e) {
    const s = snap(b * PI);
    p.hipX = s * (12 + 26 * e); p.hipY = 6 + (abs(cos(b * PI)) * 14 + 20) * e;
    p.lean = -s * (0.06 + 0.24 * e); p.head = s * (0.08 + 0.2 * e);
    if (e > 0.7) { // one arm flung high, the other low, swapping each beat
      p.left = [1.5 + s * 0.95, 0.5 + s * 0.3]; p.right = [1.5 - s * 0.95, 0.5 - s * 0.3];
      p.footL = { x: -58, y: -max(0, s) * 34 }; p.footR = { x: 58, y: -max(0, -s) * 34 }; p.smile = 1;
    } else { // fists by the shoulders
      p.left = [1.15 + s * 0.2, 1.75]; p.right = [1.15 - s * 0.2, 1.75];
      p.footL.y = -max(0, s) * 10; p.footR.y = -max(0, -s) * 10;
    }
  },
  lurch(p, b, e) {
    const s = snap((b * PI) / 2), bang = abs(sin(b * PI));
    p.footL.x = -66; p.footR.x = 66;
    p.hipX = s * 18 * (0.5 + e); p.hipY = 26 + bang * (14 + 26 * e);
    p.lean = s * (0.14 + 0.22 * e); p.head = s * 0.2 + sin(b * TAU) * 0.28 * e;
    p.left = [0.5 + bang * e * 1.4, -0.5 + s * 0.4]; p.right = [0.5 + bang * e * 1.4, -0.5 - s * 0.4];
  },
  smooth(p, b, e) {
    const s = snap(b * PI), roll = b * TAU;
    p.hipX = s * (16 + 18 * e); p.hipY = 14 + abs(sin(b * PI)) * (12 + 34 * e);
    p.lean = -s * (0.08 + 0.12 * e); p.head = -s * 0.12;
    p.left = [0.95 + sin(roll) * 0.2, -1.9 + cos(roll) * 0.3]; p.right = [0.95 - sin(roll) * 0.2, -1.9 - cos(roll) * 0.3];
    const wide = 40 + 34 * e;
    p.footL = { x: -wide, y: -max(0, s) * 14 }; p.footR = { x: wide, y: -max(0, -s) * 14 };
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
    const phase = b * PI;
    p.left = [phase * 2, 0.35 + sin(phase * 2) * 0.5]; p.right = [phase * 2 + PI, 0.35 - sin(phase * 2) * 0.5];
    p.jump += abs(sin(phase)) * 52; p.roll += sin(phase) * 0.16;
    p.hipX += sin(phase * 2) * 20; p.hipY = 34 * abs(cos(phase));
    p.footL = { x: -62 - 14 * abs(sin(phase)), y: -abs(sin(phase)) * 18 };
    p.footR = { x: 62 + 14 * abs(sin(phase)), y: -abs(sin(phase)) * 18 };
    p.head += sin(phase * 4) * 0.22; p.smile = 1;
  },
  spin(p, b) { p.turn *= cos(b * PI) || 0.01; },
  robot(p, b) {
    const q = floor(b * 2) % 4;
    p.hipX = [0, 12, 0, -12][q]; p.lean = 0; p.head = [0, 0.3, 0, -0.3][q];
    p.left = [[1.5, 1.5], [1.5, -1.5], [1.5, 0], [1.5, 1.5]][q];
    p.right = [[1.5, -1.5], [1.5, 1.5], [1.5, 1.5], [1.5, 0]][q];
  },
  sprinkler(p, b) {
    p.left = [2.3, 2.2]; p.right = [1.55 + sin(b * TAU * 2) * 0.1, 0];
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
    suit: '#6f7177', dark: '#4d4f56', trim: '#f2f2f0', cuff: '#6f7177', shoe: '#33302f', windows: 'classic',
  },
  oyster: {
    ...HE, name: 'OYSTER', base: 'lurch', hat: 'bandana', torso: 'hoodie', width: 1.06, collar: true,
    suit: '#d21f26', dark: '#1d1a1c', trim: '#f3f0ec', cuff: '#d21f26', shoe: '#141214', windows: 'wide',
  },
  tayne: {
    ...HE, name: 'Tayne', base: 'smooth', hat: 'fedora', torso: 'baroque', width: 0.98, shades: true,
    suit: '#c98412', dark: '#1a1718', trim: '#1a1718', cuff: '#c98412', shoe: '#1a1718', windows: 'tayne',
  },
};

// Seen only in the closing flourish.
export const EXTRAS = {
  mozzarell: {
    ...HE, name: 'MOZZA-RELL', title: 'CINCO ID', base: 'lurch', hat: 'cap', torso: 'tank', width: 1.04,
    suit: '#dcb47c', dark: HE.skin, trim: '#d8301f', sleeve: HE.skin, cuff: HE.skin, shoe: '#f1f1ee', shorts: '#8a8d92',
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
  const waist = Math.round(floor - 182 * scale);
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
    for (const k of [-1, 1]) shape(g, d.dark, () => { g.moveTo(k * 22, -127); g.lineTo(k * 38, -100); g.lineTo(k * 28, -92); g.lineTo(k * 16, -44); g.closePath(); }, 3.5);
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

  const hip = [p.hipX, -168 + p.hipY];
  const w = d.width;
  for (const [side, foot] of [[-1, p.footL], [1, p.footR]]) {
    const top = [hip[0] + side * 16 * w, hip[1] - 4], ankle = [foot.x, foot.y - 14];
    const knee = joint(...top, ...ankle, 82, 82, -side);
    limb(g, [top, knee, ankle], 25 * w, d.dark);
    if (d.shorts) limb(g, [top, [top[0] + (knee[0] - top[0]) * 0.72, top[1] + (knee[1] - top[1]) * 0.72]], 31 * w, d.shorts);
    shape(g, d.shoe, () => { g.ellipse(foot.x + side * 11, foot.y - 9, 25, 11, 0, PI, TAU); g.lineTo(foot.x + side * 11 + 25, foot.y); g.lineTo(foot.x + side * 11 - 25, foot.y); g.closePath(); });
  }

  g.save();
  g.translate(...hip); g.rotate(p.lean);
  if (d.coat) shape(g, d.dark, () => { // coat tails swing behind the lean
    const k = -p.lean * 60;
    g.moveTo(-40 * w, -60); g.lineTo(-46 * w + k, 62); g.lineTo(-10 + k, 54); g.lineTo(0, 0); g.lineTo(10 + k, 54); g.lineTo(46 * w + k, 62); g.lineTo(40 * w, -60); g.closePath();
  });
  shape(g, d.suit, () => {
    g.moveTo(-31 * w, 10); g.quadraticCurveTo(-32 * w, -50, -47 * w, -112);
    g.quadraticCurveTo(-30 * w, -130, 0, -130); g.quadraticCurveTo(30 * w, -130, 47 * w, -112);
    g.quadraticCurveTo(32 * w, -50, 31 * w, 10); g.quadraticCurveTo(0, 18, -31 * w, 10);
  });
  g.save(); g.scale(w, 1); (TORSOS[d.torso] ?? TORSOS.tie)(g, d, beat); g.restore();
  limb(g, [[0, -130], [0, -146]], 18, d.skin);
  if (d.collar) limb(g, [[-10, -137], [10, -137]], 7, '#141214');

  g.save();
  g.translate(0, -156); g.rotate(p.head);
  drawHead(g, d, p, beat);
  g.save(); g.translate(0, -62 - p.hatLift); g.rotate(p.hatRoll); (HATS[d.hat] ?? HATS.top)(g, d, beat); g.restore();
  g.restore();

  for (const [side, arm] of [[-1, p.left], [1, p.right]]) {
    const s = [side * 43 * w, -110], a = arm[0], c = arm[0] + arm[1];
    const e = [s[0] + side * sin(a) * 60, s[1] + cos(a) * 60];
    const h = [e[0] + side * sin(c) * 54, e[1] + cos(c) * 54];
    limb(g, [s, e, h], 22, d.sleeve ?? d.suit);
    limb(g, [[e[0] + (h[0] - e[0]) * 0.86, e[1] + (h[1] - e[1]) * 0.86], h], 23, d.cuff ?? d.trim);
    const out = [h[0] + side * sin(c) * 13, h[1] + cos(c) * 13];
    shape(g, d.skin, () => g.arc(...out, 13, 0, TAU));
    limb(g, [out, [out[0] + side * sin(c) * 15, out[1] + cos(c) * 15]], 5, d.skin);
  }
  g.restore();
  g.restore();
}
