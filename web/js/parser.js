// Turns loose, polite, possibly misheard English into a list of actions.
// Pure functions only, so it can be tested without a browser.

export const BUILT_IN_NAMES = {
  celeryman: ['celery man', 'celery', 'salary man', 'celebrity man'],
  oyster: ['oyster', 'oister', 'hoister'],
  tayne: ['tayne', 'tane', 'tain', 'taine', 'thane', 'tayn'],
};

const MOVES = {
  hatwobble: ['hat wobble', 'wobble', 'hat wabble', 'hot wobble'],
  flarhgunnstow: ['flarhgunnstow', 'flargunstow', 'flar gun stow', 'flargan stow', 'largan stow'],
  spin: ['spin', 'spinning', 'twirl'],
  robot: ['robot'],
  sprinkler: ['sprinkler'],
  twist: ['twist', 'twisting'],
  slide: ['slide', 'moonwalk'],
};

export const COLORS = {
  red: '#d8262f', orange: '#ee7a1c', yellow: '#f2cb26', green: '#3d9b3a',
  teal: '#13908f', blue: '#2a56c6', purple: '#7a36b8', pink: '#ee5fa7',
  gold: '#d2a129', silver: '#b4bcc6', white: '#f4f2ea', black: '#25232b',
};

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    }
    row = next;
  }
  return row[b.length];
}

const allowance = (n) => (n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0);

// Words that decide what a command does. A typo in one of these must not turn
// the command into a different one.
const KEYWORDS = ['computer', 'printout', 'print', 'add', 'load', 'remove', 'stop', 'sequence', 'sequences',
  'new', 'another', 'nude', 'smile', 'smiling', 'music', 'faster', 'slower', 'bigger', 'smaller', 'freeze', 'clear', 'later', 'yes'];
// Real words that are one letter away from a keyword.
const LEAVE = new Set(['point', 'paint', 'late', 'layer', 'fasten', 'slowed', 'removed', 'prints', 'printed', 'smiles', 'smiled', 'printouts',
  'dad', 'remote', 'pint', 'shower', 'sentence', 'sentences', 'commute', 'composer', 'compiler', 'latter', 'laser', 'foster', 'sailing']);

const swapped = (a, b) => {
  if (a.length !== b.length) return false;
  const i = [...a].findIndex((c, n) => c !== b[n]);
  return i >= 0 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
};

export function correct(text) {
  return text.replace(/[a-z]+/gi, (word) => {
    const w = word.toLowerCase();
    if (w === 'ad') return 'add';
    if (w.length < 3 || KEYWORDS.includes(w) || LEAVE.has(w)) return word;
    return KEYWORDS.find((k) => swapped(w, k))
      ?? KEYWORDS.find((k) => k.length >= 5 && k[0] === w[0] && distance(w, k) <= (k.length >= 8 ? 2 : 1))
      ?? word;
  });
}

// Finds vocabulary entries in the words, tolerating small spelling errors.
function find(words, vocab) {
  const hits = [];
  for (const [id, aliases] of Object.entries(vocab)) {
    let best = null;
    for (const alias of aliases) {
      const target = alias.replace(/[^a-z0-9]/gi, '').toLowerCase();
      for (let size = 1; size <= 3; size++) {
        for (let at = 0; at + size <= words.length; at++) {
          const d = distance(words.slice(at, at + size).join(''), target);
          if (d <= allowance(target.length) && (!best || d < best.d)) best = { id, at, d };
        }
      }
    }
    if (best) hits.push(best);
  }
  return hits.sort((a, b) => a.at - b.at);
}

function has4d(words) {
  const compact = words
    .map((w) => ({ four: '4', three: '3', forty: '40', dee: 'd', thirty: '30' }[w] ?? w))
    .join('');
  return /4[d0]*3d?3d?3?/.test(compact);
}

const VERBS = [
  ['remove', /\b(remove|lose|delete|drop|get rid of|take (away|out|off)|without|unload)\b/],
  ['stop', /\b(stop|disengage|disable|turn off|cut|no more|kill|end)\b/],
  ['add', /\b(add|bring in|include|combine|along with|together with|plus|also)\b/],
  ['load', /\b(load|show|start|open|run|play|pull up|bring up|put up|give me|get me|let me see|switch to)\b/],
];

export function parse(text, names = BUILT_IN_NAMES, spelling = true) {
  const clean = (spelling ? correct(text) : text)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9,;.!? ]/g, ' ')
    .replace(/([\dd])\s*,\s*(?=\d)/g, '$1');
  const addressed = /\bcomputer\b/.test(clean);
  const body = clean.replace(/\b(computer|please|okay|ok|hey|uh|um)\b/g, ' ');
  const whole = body.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const result = (actions) => ({ addressed, actions, text: whole });

  if (!whole) return result(addressed ? [{ type: 'attention' }] : []);
  if (/^(yes|yeah|yep|yup|sure|mm ?hmm|uh huh|affirmative|do it|go ahead|absolutely|yes i would|id love to)\b/.test(whole))
    return result([{ type: 'yes' }]);
  if (/^(no|nope|nah|negative|not now|cancel|never mind|nevermind)( thanks?| thank you)?$/.test(whole))
    return result([{ type: 'no' }]);
  if (/\b(nude|naked|undressed|topless|no clothes)\b/.test(whole)) return result([{ type: 'nude' }]);
  if (/\bget into\b/.test(whole)) return result([{ type: 'praise' }]);
  if (/^(help|what can (you|i) (do|say))/.test(whole)) return result([{ type: 'help' }]);

  const actions = [];
  let verb = null;
  let context = [];
  const clauses = body.split(/[,;.!?]|\b(?:and|then|with)\b/).filter((c) => c.trim());
  for (let i = 0; i < clauses.length; i++) {
    const clause = clauses[i];
    const words = clause.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const s = words.join(' ');
    const said = VERBS.find(([, re]) => re.test(s))?.[0];
    const inherited = !said && verb !== null;
    if (said) verb = said;
    const off = verb === 'stop' || verb === 'remove' || /\boff\b/.test(s);
    const before = actions.length;

    const dimension = has4d(words);
    const dancers = find(words, names);
    if (dancers.length) context = dancers.map((d) => d.id);
    const target = dancers[0]?.id ?? null;

    if (/\b(print|printout|printouts|print out|hard ?copy)\b/.test(s)) {
      // A pause can separate the request from the name: "a printout, Oyster smiling".
      const next = clauses[i + 1] ?? '';
      const late = target || VERBS.some(([, re]) => re.test(next)) ? null : find(next.split(/\s+/).filter(Boolean), names)[0]?.id;
      if (late) i++;
      actions.push({
        type: 'print', dancer: target ?? late ?? null, smile: /\bsmil/.test(whole),
        paper: /\b(printer|paper)\b/.test(whole),
      });
      verb = null;
      continue;
    }
    if (/\b(beta|new|another|experimental|surprise)\b/.test(s) && !dancers.length) {
      actions.push({ type: 'beta' });
      continue;
    }
    if (dimension) actions.push({ type: 'dimension', on: !off });

    const moves = find(words, MOVES).filter((m) => !dancers.some((d) => d.at === m.at));
    for (const m of moves) {
      actions.push({ type: 'move', move: m.id, on: !off, dancer: target ?? context.at(-1) ?? null });
    }
    if (/\bsmil/.test(s)) actions.push({ type: 'smile', on: !off, dancer: target });
    if (/\b(faster|speed up|quicker)\b/.test(s)) actions.push({ type: 'speed', by: 1.2 });
    if (/\b(slower|slow down|slow it)\b/.test(s)) actions.push({ type: 'speed', by: 1 / 1.2 });
    if (/\b(bigger|larger|enlarge|zoom in)\b/.test(s)) actions.push({ type: 'size', by: 1.2, dancer: target });
    if (/\b(smaller|shrink|zoom out)\b/.test(s)) actions.push({ type: 'size', by: 1 / 1.2, dancer: target });
    if (/\b(freeze|pause|hold it)\b/.test(s)) actions.push({ type: 'freeze', on: true });
    if (/\b(unfreeze|resume|continue|unpause)\b/.test(s)) actions.push({ type: 'freeze', on: false });
    if (/\b(music|sound|audio)\b/.test(s)) actions.push({ type: 'music', on: !off && !/\bmute\b/.test(s) });
    if (/\b(clear|reset|everything|everyone|all of (it|them))\b/.test(s) && (off || /\b(clear|reset)\b/.test(s)))
      actions.push({ type: 'clear' });
    const color = words.find((w) => COLORS[w]);
    if (color) actions.push({ type: 'color', color, dancer: target });

    // A bare name means "load it", unless the name was only saying who to change.
    const modified = actions.length > before && !(dimension && actions.length === before + 1);
    const explicit = said === 'load' || said === 'add' || (inherited && (verb === 'load' || verb === 'add'));
    if (dancers.length && (!modified || (explicit && moves.length))) {
      const loads = dancers.map((d, nth) => {
        const count = dimension ? 1 : NUMBERS[words[d.at - 1]] ?? 1;
        let type = verb === 'add' ? 'add' : off ? 'remove' : 'load';
        if (type === 'load' && (nth > 0 || inherited)) type = 'add';
        return { type, dancer: d.id, count };
      });
      // Dancers must be on stage before their moves are applied.
      actions.splice(before, 0, ...loads);
    }
  }
  if (!actions.length && /\b(thank you|thanks|great|nice|good|wow|perfect|awesome|cool)\b/.test(whole))
    actions.push({ type: 'praise' });
  return result(actions);
}
