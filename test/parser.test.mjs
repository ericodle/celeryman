import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../web/js/parser.js';

const brief = (text) =>
  parse(text).actions.map((a) =>
    [a.type, a.dancer, a.move, a.color, a.count > 1 ? a.count : null,
      a.on === false ? 'off' : null, a.type === 'print' && a.smile ? 'smiling' : null]
      .filter(Boolean).join(':'));

const cases = {
  'Computer, load up Celery Man, please.': ['load:celeryman'],
  'load up salary man': ['load:celeryman'],
  'Could you kick up the 4d3d3d3?': ['dimension'],
  'kick up the 4D, 3D, 3D, 3': ['dimension'],
  'kick up the four d three d three d three': ['dimension'],
  'Turn off the 4d3d3d3': ['dimension:off'],
  'Add Oyster': ['add:oyster'],
  'Load up Celery Man and Oyster': ['load:celeryman', 'add:oyster'],
  'Computer, add sequence Oyster and kick up the 4d3d3d3': ['add:oyster', 'dimension'],
  'Can you give me a printout of Oyster smiling?': ['print:oyster:smiling'],
  'Give me a printout, a Oyster smiling.': ['print:oyster:smiling'],
  'Print': ['print'],
  'Print it and load Tayne': ['print', 'load:tayne'],
  'Do we have any new sequences?': ['beta'],
  'Yes, please': ['yes'],
  'No thanks': ['no'],
  'Can I get a hat wobble?': ['move:hatwobble'],
  'And a Flarhgunnstow?': ['move:flarhgunnstow'],
  'flargun stow': ['move:flarhgunnstow'],
  'Stop the hat wobble': ['move:hatwobble:off'],
  'Load Tayne with a hat wobble and a Flarhgunnstow':
    ['load:tayne', 'move:tayne:hatwobble', 'move:tayne:flarhgunnstow'],
  'Now Tayne I can get into': ['praise'],
  'Is there any way to generate a nude Tayne?': ['nude'],
  'show me three Taynes': ['load:tayne:3'],
  'remove oyster': ['remove:oyster'],
  'get rid of Oyster and add Tayne': ['remove:oyster', 'add:tayne'],
  'make tayne purple': ['color:tayne:purple'],
  'faster': ['speed'],
  'stop the music': ['music:off'],
  'clear everything': ['clear'],
  'Computer?': ['attention'],
  'what time is dinner': [],
};

for (const [text, expected] of Object.entries(cases)) {
  test(text, () => assert.deepEqual(brief(text), expected));
}

test('generated names are recognized', () => {
  const names = { b1: ['Glorvane'] };
  assert.equal(parse('load up glorvain', names).actions[0].dancer, 'b1');
});
