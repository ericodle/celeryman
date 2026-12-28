import { correct, parse, BUILT_IN_NAMES } from './parser.js';
import { SCRIPT } from './script.js';
import { inventDancer, unfinishedPortrait } from './dancers.js';
import { Stage, MAX_ON_STAGE, CLOSE_COLORS } from './stage.js';
import { Music, clock } from './music.js';
import { Mic } from './mic.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const desktop = $('#desktop');
const stage = new Stage(desktop);
const music = new Music();
const names = { ...BUILT_IN_NAMES };
const MOVE_NAMES = { hatwobble: 'HAT WOBBLE', flarhgunnstow: 'FLARHGUNNSTOW', spin: 'SPIN', robot: 'ROBOT', sprinkler: 'SPRINKLER', twist: 'TWIST', slide: 'SLIDE' };
let status = { voice: false, hearing: false, custom: [] };
let pending = null; // a question waiting for yes or no
let focus = null; // the dancer most recently mentioned
let speaking = false;
let nudeAsked = false;
let user = null; // asked for before anything else
let commanded = false; // the user has started, so skip the opening question

function fit() {
  const k = Math.min(innerWidth / 1280, innerHeight / 720);
  desktop.style.transform = `translate(${(innerWidth - 1280 * k) / 2}px, ${(innerHeight - 720 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit); fit();

// ---- Who is using the computer ----

const tayneLine = () => `Hey ${user}, I'm Tayne, your latest dancer. I can't wait to entertain you.`;
const phoneLine = () => `Excuse me, ${user}. Your wife is on the phone. It's an emergency.`;
const NAME_QUESTION = 'What is your name?';
let named;
const introduced = new Promise((r) => { named = r; });

// "My name is eo." -> "Eo". Null if it doesn't look like a name.
function nameFrom(text) {
  const bare = text.trim()
    .replace(/^(well|um|uh|hi|hello|hey)\b[,.! ]*/i, '')
    .replace(/^(my name is|my names|my name's|the name is|the name's|i am|i'm|im|it is|it's|its|this is|call me|you can call me)\s+/i, '')
    .replace(/[^\p{L}\p{M}\p{N}' .-]/gu, '').replace(/[ .]+$/, '').replace(/\s+/g, ' ').trim();
  if (!bare || bare.length > 24 || bare.split(' ').length > 3 || !/\p{L}/u.test(bare)) return null;
  return bare.replace(/(^|[ -])(\p{L})/gu, (m, gap, letter) => gap + letter.toUpperCase());
}

function introduce(text, spoken) {
  music.unlock();
  const isCommand = parse(text, names, false).actions.some((a) => a.type !== 'praise');
  const name = isCommand ? null : nameFrom(text);
  if (!name) { if (!spoken || isCommand) say(NAME_QUESTION); return; }
  user = name;
  $('#terminal .name').textContent = `${user}'s COMPUTER`;
  $('.greeting')?.remove();
  named();
  // Have the lines that use the name ready before they are needed.
  for (const [line, who] of [[`Yes, ${user}.`, 'computer'], [tayneLine(), 'tayne'], [phoneLine(), 'computer']]) fetch(speechUrl(line, who)).catch(() => {});
}

// ---- Dialogs ----

function dialog(title, w, h, y, cls = 'dialog') {
  const d = stage.window({ x: (1280 - w) / 2, y, w, h, title, style: 'panel' });
  d.win.classList.add(cls);
  return d;
}
const add = (parent, tag, props) => { const e = Object.assign(document.createElement(tag), props); parent.append(e); return e; };

function progress(body) { return add(add(body, 'div', { className: 'progress' }), 'div', {}); }
async function fill(bar, ms) {
  const steps = 14;
  for (let i = 1; i <= steps; i++) { await wait((ms / steps) * (0.4 + Math.random() * 1.2)); bar.style.width = `${(i / steps) * 100}%`; }
}

function splash() {
  const { win, body } = dialog('', 698, 484, 92);
  const c = add(body, 'canvas', { className: 'head', width: 688, height: 252 }), g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 688, 0);
  sky.addColorStop(0, '#ffc21a'); sky.addColorStop(0.25, '#e6e02a'); sky.addColorStop(0.5, '#e2d92c'); sky.addColorStop(0.68, '#ff9a08'); sky.addColorStop(1, '#ffa01e');
  g.fillStyle = sky; g.fillRect(0, 0, 688, 252);
  g.save(); g.beginPath(); // a head and shoulders in outline
  g.moveTo(262, 252); g.bezierCurveTo(300, 236, 304, 226, 300, 196); g.bezierCurveTo(268, 170, 262, 130, 264, 86);
  g.bezierCurveTo(270, -14, 424, -14, 430, 86); g.bezierCurveTo(432, 130, 424, 170, 394, 196); g.bezierCurveTo(390, 226, 396, 236, 434, 252); g.closePath(); g.clip();
  const f = g.createLinearGradient(262, 0, 434, 0); f.addColorStop(0, '#04333f'); f.addColorStop(0.6, '#075a86'); f.addColorStop(1, '#1b52e0');
  g.fillStyle = f; g.fillRect(250, 0, 200, 252); g.strokeStyle = '#48c8ea'; g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { g.strokeRect(264 + i * 19, -5, 19, 300); g.strokeRect(240, i * 19, 220, 19); }
  g.restore();
  add(body, 'h1', { textContent: 'Cinco Identity Generator 2.5' });
  const bar = progress(body);
  add(body, 'p', { textContent: 'please wait...' }).style.marginTop = '14px';
  return { win, bar };
}

async function loading(name) {
  const { win, body } = dialog('Cinco Identity Generator 2.5', 698, 218, 243);
  add(body, 'div', { className: 'gap' });
  const bar = progress(body);
  add(body, 'p', { textContent: `Loading ${name.toUpperCase()}, please wait...` });
  await fill(bar, 1300); await wait(150);
  win.remove();
}

// ---- Beta sequences: Tayne first each time the program opens, then invented ones, which are kept ----

let saved = {};
try { saved = JSON.parse(localStorage.betas ?? '{}'); } catch { /* start fresh */ }
const register = (id, def) => { stage.library[id] = def; names[id] = [def.name]; };
for (const [id, def] of Object.entries(saved)) register(id, def);
let tayneOffered = false;

function offerBeta() {
  let id = 'tayne', keep = () => { tayneOffered = true; };
  if (tayneOffered) {
    const def = inventDancer(Object.values(stage.library).map((d) => d.name));
    def.close = CLOSE_COLORS[Math.floor(Math.random() * CLOSE_COLORS.length)];
    id = `beta-${def.name.toLowerCase()}`;
    keep = () => { register(id, def); saved[id] = def; localStorage.betas = JSON.stringify(saved); };
  }
  const clearAsk = askBig('I have a BETA sequence\nI have been working on.\nWould you like to see it?');
  pending = {
    topic: 'beta',
    yes: () => { clearAsk(); keep(); stage.clear(); later(async () => { await loading('BETA'); stage.add(id); focus = id; changed(); if (id === 'tayne') say(tayneLine(), `Hey ${user}, I'm Tayne.`, 'tayne'); }); return 'Okay.'; },
    no: () => { clearAsk(); step = lineAt('beta'); return 'Okay.'; },
  };
  return { show: '', say: "I have a beta sequence I've been working on. Would you like to see it?" };
}

// The full-size terminal, used when the computer has something to ask.
function askBig(text) {
  document.querySelector('.big')?.remove();
  const d = dialog(`${user}'s COMPUTER`, 710, 380, 130, 'big');
  add(d.win, 'div', { className: 'foot', textContent: 'Total' });
  const line = add(d.body, 'span', { className: 'cursor' });
  type(line, text, 38);
  desktop.classList.add('asking');
  $('#windows').querySelectorAll('.win:not(.big), .float').forEach((w) => { w.style.visibility = 'hidden'; });
  return () => { d.win.remove(); desktop.classList.remove('asking'); $('#windows').querySelectorAll('.win, .float').forEach((w) => { w.style.visibility = ''; }); };
}

// ---- Not suitable for work, and the emergency ----

function nude() {
  if (!nudeAsked) { nudeAsked = true; return 'Not computing. Please repeat.'; }
  nudeAsked = false;
  const clearAsk = askBig('This is not suitable for work.\nAre you sure?');
  pending = {
    topic: 'nude',
    yes: () => {
      clearAsk();
      const { win, body } = stage.window({ x: 512, y: 17, w: 375, h: 640, title: 'Tayne', style: 'tall' });
      win.classList.add('extra');
      reveal(win, body).then(() => {
        if (win.isConnected) emergency();
        else if (step === -1) { step = lineAt('beta'); showHint(); }
      });
      return 'Okay.';
    },
    no: () => { clearAsk(); step = lineAt('nude'); return 'Okay.'; },
  };
  return { show: '', say: 'This is not suitable for work. Are you sure?' };
}

// Loads the picture a strip at a time, like a slow modem, down to the waist.
async function reveal(win, body) {
  const c = add(body, 'canvas', { width: 365, height: 566 }), g = c.getContext('2d');
  const picture = unfinishedPortrait(c.width, c.height), label = win.querySelector('.label');
  g.fillStyle = '#fafafa'; g.fillRect(0, 0, c.width, c.height);
  const strip = 8;
  for (let y = 0; y < picture.height && win.isConnected; y += strip) {
    const h = Math.min(strip, picture.height - y);
    g.drawImage(picture, 0, y, c.width, h, 0, y, c.width, h);
    label.textContent = `Loading image... ${Math.round(((y + h) / c.height) * 100)}%`;
    await wait(130 + Math.random() * 110);
  }
}

function emergency() {
  desktop.classList.add('calling');
  const win = Object.assign(document.createElement('section'), { className: 'win call' });
  Object.assign(win.style, { left: '595px', top: '376px', width: '210px', height: '316px', zIndex: 89000 });
  win.innerHTML = `<header class="bar"><i class="menu"></i><span class="name" style="background:#0a1fb0"></span><i class="down"></i></header>
    <div class="label" style="font-size:14px">INCOMING CALL</div>
    <div class="body"><div class="number">EMERGENCY</div><div class="who"><svg width="80" height="80" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>WIFE</div></div>`;
  desktop.append(win);
  const end = () => { win.remove(); desktop.classList.remove('calling'); };
  const decline = () => { end(); step = -1; later(finish); return { show: '', say: '' }; };
  pending = {
    topic: 'call', no: decline, later: decline,
    yes: () => { end(); return 'Connecting.'; },
    drop: () => { end(); step = lineAt('beta'); }, // did something else instead
  };
  say(phoneLine(), `Excuse me, ${user}.`);
  step = lineAt('call'); showHint();
}

// The flourish, then a cut to black, then the program closes itself.
let finished = false;
async function finish() {
  finished = true;
  if (micOn) { micOn = false; mic.stop(); }
  $('#terminal').hidden = true;
  $('#printout').hidden = true;
  music.on = true; music.parts = 3;
  clock.change((c) => { c.frozen = false; c.bpm = 150; });
  await stage.finale();
  music.on = false; stage.clear();
  const end = add(desktop, 'div', { id: 'end' });
  await wait(900);
  window.close();
  // A browser may refuse to close a tab the program did not open itself.
  await wait(600);
  end.textContent = 'You can close this window.';
}

// ---- Carrying out commands ----

const nameOf = (id) => stage.library[id].name;
let queue = [];
const later = (fn) => queue.push(fn); // runs after the reply has been given
let busy = Promise.resolve();

function act(a) {
  const target = a.dancer ?? focus ?? stage.layers.at(-1)?.id;
  // A sequence that this same command is still loading counts as on stage.
  const needs = (fn) => {
    if (!target || (!stage.of(target).length && !loadingNow.has(target))) return 'No sequence is loaded.';
    if (loadingNow.has(target)) { later(() => stage.of(target).forEach(fn)); return null; }
    stage.of(target).forEach(fn); return null;
  };
  switch (a.type) {
    case 'attention': return 'Yes?';
    case 'load': case 'add': {
      const fresh = a.type === 'load';
      if (!fresh && stage.layers.length + loadingNow.size >= MAX_ON_STAGE) return `Unable to comply. The limit is ${MAX_ON_STAGE} dancers.`;
      focus = a.dancer; loadingNow.add(a.dancer);
      later(async () => {
        if (fresh) { stage.clear(); await loading(nameOf(a.dancer)); }
        stage.add(a.dancer, a.count); loadingNow.delete(a.dancer);
      });
      return fresh ? `Yes, ${user}.` : { show: `add sequence: ${nameOf(a.dancer).toUpperCase()}`, say: 'Yes.' };
    }
    case 'remove': {
      const gone = stage.remove(a.dancer);
      if (focus === a.dancer) focus = stage.layers.at(-1)?.id ?? null;
      return gone ? 'Yes.' : `${nameOf(a.dancer)} is not running.`;
    }
    case 'clear': stage.clear(); stage.dimension = false; focus = null; return 'Yes.';
    case 'dimension': setTimeout(() => stage.engage(a.on), 600); return a.on ? '4d3d3d3 Engaged.' : '4d3d3d3 Disengaged.';
    case 'move': return needs((l) => { focus = target; stage.move(l, a.move, a.on); }) ?? { show: `${MOVE_NAMES[a.move]}${a.on ? '' : ' OFF'}`, say: 'Yes.' };
    case 'smile': return needs((l) => { l.smile = a.on; }) ?? 'Yes.';
    case 'color': return needs((l) => stage.recolor(l, a.color)) ?? { show: a.color.toUpperCase(), say: 'Yes.' };
    case 'size': return needs((l) => { l.scale = Math.min(1.7, Math.max(0.4, l.scale * a.by)); }) ?? 'Yes.';
    case 'speed': clock.change((c) => { c.bpm = Math.min(220, Math.max(60, c.bpm * a.by)); }); return 'Yes.';
    case 'freeze': clock.change((c) => { c.frozen = a.on; }); return 'Yes.';
    case 'music': music.on = a.on; return 'Yes.';
    case 'beta': return offerBeta();
    case 'print': if (!target) return 'No sequence is loaded.'; print(target, a); return { show: `PRINT: ${nameOf(target).toUpperCase()}`, say: 'Yes.' };
    case 'nude': return nude();
    case 'praise': return `Yes, ${user}.`;
    case 'help': return hintText() || `Yes, ${user}.`;
    case 'yes': case 'no': case 'later': { const p = pending; pending = null; return p ? (p[a.type] ?? p.no)() : 'Yes?'; }
  }
}
const loadingNow = new Set();

function command(text, spoken = false) {
  if (finished) return;
  if (!user) return introduce(text, spoken);
  music.unlock();
  // Typing has to match the suggestion. Speech can't: it arrives without reliable punctuation.
  if (!spoken && text.replace(/[‘’]/g, "'") !== hintText()) return void say('Not computing. Please repeat.');
  let { actions, addressed } = parse(text, names);
  if (/\blater\b|important work/i.test(correct(text)) && pending?.later) actions = [{ type: 'later' }];
  if (/^\s*(all ?right|alright|okay|ok)\b[.!]?\s*$/i.test(text) && pending) actions = [{ type: 'yes' }];
  // Ignore room chatter: spoken words that aren't a command or meant for us.
  if (spoken && !addressed && (!actions.length || (['yes', 'no'].includes(actions[0].type) && !pending))) return;
  commanded = true;
  $('.greeting')?.remove();
  $('#hint').textContent = spoken ? `Heard: ${text}` : '';
  if (pending && actions.length && !['yes', 'no', 'later'].includes(actions[0].type)) { const p = pending; pending = null; (p.drop ?? p.no)(); }
  else if (pending?.topic === 'call' && !actions.length) step = lineAt('call');
  if (actions[0]?.type !== 'nude') nudeAsked = false;
  queue = [];
  const replies = actions.map((a) => {
    const line = lineFor(a), answer = act(a);
    if (answer !== 'No sequence is loaded.') advance(line);
    return answer;
  }).filter(Boolean);
  const jobs = queue;
  if (!replies.length) replies.push('Not computing. Please repeat.');
  const show = replies.at(-1).show ?? replies.at(-1);
  const said = [...new Set(replies.map((r) => r.say ?? r))];
  // "Yes." adds nothing when there is something more specific to say.
  say((said.length > 1 ? said.filter((s) => s !== 'Yes.') : said).join(' '), show);
  changed();
  busy = busy.then(async () => { for (const job of jobs) await job(); changed(); if (spoken) await wait(1200); if (!stage.layers.length && !pending && step < lineAt('beta')) step = 0; showHint(); }).catch((e) => { console.error(e); loadingNow.clear(); });
}

function changed() { if (!finished) music.parts = stage.layers.length; }
// If the user closes the dancer that the next line is about, go back to a line that works.
stage.onClose = () => {
  changed();
  if (!stage.of(focus).length) focus = stage.layers.at(-1)?.id ?? null;
  if (stage.layers.length || pending || loadingNow.size) return;
  if (step >= 0 && step < lineAt('beta')) step = 0;
  else if (['hatwobble', 'flarhgunnstow'].includes(SCRIPT[step]?.[0])) step = lineAt('beta');
  showHint();
};

// The page comes out of a printer a line at a time, then clears itself away.
let printing = 0;
async function print(id, { smile, paper }) {
  const sheet = stage.printout(id, smile), slip = $('#printout'), mine = ++printing;
  const note = slip.querySelector('p'), head = slip.querySelector('.head');
  const current = () => printing === mine && !slip.hidden;
  slip.querySelector('.page').replaceChildren(sheet);
  sheet.style.transform = 'translateY(100%)';
  note.textContent = 'Printing...'; slip.classList.remove('away'); slip.hidden = false;
  const saved = save(sheet, id, smile, paper);
  const lines = 26, pass = 150;
  for (let i = 1; i <= lines && current(); i++) {
    head.style.left = i % 2 ? '88%' : '0%';
    music.printerPass(pass / 1000);
    await wait(pass);
    sheet.style.transform = `translateY(${100 - (i / lines) * 100}%)`;
  }
  const message = await saved;
  if (!current()) return;
  note.textContent = message;
  await wait(4500);
  if (!current()) return;
  slip.classList.add('away');
  await wait(700);
  if (current()) slip.hidden = true;
}

async function save(sheet, id, smile, paper) {
  try {
    const blob = await new Promise((r) => sheet.toBlob(r, 'image/png'));
    const name = `${nameOf(id)}${smile ? ' smiling' : ''}`;
    const res = await fetch(`/api/print?name=${encodeURIComponent(name)}&paper=${paper ? 1 : 0}`, { method: 'POST', body: blob });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return `Saved to ${data.file.split('/').slice(-2).join('/')}${paper ? (data.paper ? ', sent to printer' : ', no printer available') : ''}.`;
  } catch (e) { return `Could not save: ${e.message.replace(/\.?$/, '.')}`; }
}

// ---- Voice and terminal ----

const typing = new WeakMap();
async function type(node, text, ms = 45) {
  const run = {}; typing.set(node, run);
  node.textContent = '';
  for (let i = 1; i <= text.length; i++) {
    if (typing.get(node) !== run) return;
    node.textContent = text.slice(0, i);
    if (node.id === 'reply') node.classList.toggle('long', node.scrollWidth > node.clientWidth);
    await wait(ms);
  }
}
function reply(text) { $('#say').value = ''; $('#reply').className = 'cursor'; type($('#reply'), text); }

// Some words are spelled for the voice's benefit.
function speechUrl(text, who) {
  const spoken = text.replace(/4d3d3d3/g, 'four dee three dee three dee three').replace(/Tayne/g, 'Tain').replace(/OYSTER/g, 'Oyster');
  return `/api/say?who=${who}&text=${encodeURIComponent(spoken)}`;
}

let player = null;
// Resolves when the computer has finished speaking.
async function say(text, show = text, who = 'computer') {
  reply(show);
  if (!status.voice || !text) return;
  player?.pause();
  const mine = (player = new Audio(speechUrl(text, who)));
  let finished;
  const over = new Promise((r) => { finished = r; });
  const done = () => { if (player === mine) { speaking = false; music.duck(false); } finished(); };
  speaking = true; music.duck(true);
  mine.onended = mine.onerror = mine.onpause = done;
  mine.play().catch(done);
  return over;
}

// ---- The hint: the next line of the sketch ----

const lineAt = (id) => SCRIPT.findIndex(([name]) => name === id);
let step = 0; // the line to suggest next, or -1 for none

// Which line of the sketch an action amounts to. Called before it is carried out.
function lineFor(a) {
  switch (a.type) {
    case 'load': return a.dancer === 'celeryman' ? 'load' : 'beta yes';
    case 'add': return a.dancer === 'oyster' ? 'oyster' : null;
    case 'dimension': return a.on ? '4d' : null;
    case 'print': return 'print';
    case 'beta': return 'beta';
    case 'move': return a.on && SCRIPT.some(([id]) => id === a.move) ? a.move : null;
    case 'nude': return nudeAsked ? 'nude again' : 'nude';
    case 'yes': return pending?.topic === 'call' ? 'call' : pending ? `${pending.topic} yes` : null;
    default: return null;
  }
}

function advance(line) {
  if (line === 'nude yes') step = -1; // nothing to say until the phone rings
  else if (line === 'call') step = lineAt('beta'); // the sketch is over: more new sequences
  else if (line) step = lineAt(line) + 1;
}

const hintText = () => SCRIPT[step]?.[1] ?? '';
function showHint() { if (user) $('#hint').textContent = hintText() && `Next: ${hintText()}`; }

const history = []; let at = 0;
$('#terminal').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#say').value.trim();
  if (text) { history.push(text); at = history.length; command(text); }
});
const quiet = () => { typing.set($('#reply'), {}); $('#reply').textContent = ''; $('#reply').className = $('#say').value ? '' : 'cursor'; };
$('#say').addEventListener('input', quiet);
$('#say').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('#terminal').requestSubmit(); }
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  e.preventDefault();
  at = Math.max(0, Math.min(history.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
  $('#say').value = history[at] ?? ''; quiet();
});
// Typing anywhere goes to the terminal.
addEventListener('keydown', (e) => { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement?.tagName !== 'BUTTON') $('#say').focus(); });
$('#printout').addEventListener('click', () => { $('#printout').hidden = true; });
$('#full').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));

$('#quit').addEventListener('click', () => window.close());

const LABELS = { off: 'Mic off', listening: 'Listening', hearing: 'Hearing you', thinking: 'Processing' };
const problem = (m) => { $('#hint').textContent = m; setTimeout(showHint, 6000); };
let micOn = false;
const mic = new Mic({
  onText: (t) => command(t, true),
  onState: (s) => { $('#mic').textContent = LABELS[s]; $('#mic').dataset.state = s; },
  onError: (m) => problem(`Microphone: ${m.replace(/\.?$/, '.')}`),
  muted: () => speaking,
});
$('#mic').addEventListener('click', async () => {
  music.unlock();
  if (micOn) { micOn = false; return mic.stop(); }
  if (!status.hearing) return problem('Speech recognition is not installed. Run ./setup.sh.');
  try { await mic.start(); micOn = true; } catch (e) { mic.stop(); problem(`Microphone: ${e.message.replace(/\.?$/, '.')}`); }
});

// ---- Start ----

(function loop() { stage.frame(); requestAnimationFrame(loop); })();
$('#reply').className = 'cursor';
try { status = await (await fetch('/api/status')).json(); } catch { problem('The local server is not responding.'); }
for (const file of status.custom) {
  const name = file.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const video = Object.assign(document.createElement('video'), { src: `custom/${encodeURIComponent(file)}`, loop: true, muted: true, playsInline: true });
  video.play().catch(() => {});
  register(`custom-${file}`, { name, video, base: 'shuffle', windows: 'classic' });
}

const hour = new Date().getHours();
const time = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'night';
// A question, with the answer to give shown under it. It has to be said or typed.
function ask(question, answer) {
  const { win, body } = dialog('Cinco Identity Generator 2.5', 640, answer ? 218 : 120, 200);
  win.classList.add('greeting');
  add(body, 'p', { textContent: question });
  if (answer) add(body, 'p', { className: 'option', textContent: answer });
  $('#say').focus();
}

const intro = splash();
await Promise.all([say(NAME_QUESTION), fill(intro.bar, 2600)]);
intro.win.remove();
if (!user) { ask(NAME_QUESTION); $('#hint').textContent = 'Say or type your name.'; }
await introduced;

$('#hint').textContent = '';
const greeting = `Good ${time}, ${user}. What will your first sequence of the day be?`;
await say(greeting, `Good ${time}, ${user}.`);
if (!commanded) { ask(greeting, hintText()); showHint(); }
