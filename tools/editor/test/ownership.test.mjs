import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../../../' + file, import.meta.url), 'utf8');

test('IDE instructions and generated games preserve independent product ownership', () => {
  const manifest = JSON.parse(read('tools/editor/new-project-template.json'));
  const game = manifest.files.find(file => file.path === 'AGENTS.md')?.text;
  assert.ok(game);
  const guide = read('node_modules/@morvillestudios/maverick/docs/AI-GUIDE.md');
  const ide = read('AGENTS.md');
  for (const product of ['Maverick', 'Avatarium', 'Cinemo']) {
    for (const text of [game, guide, ide]) assert.ok(text.includes(product), product);
  }
  assert.match(ide, /Maverick IDE/);
  assert.match(game, /Do not duplicate engine behavior/);
  assert.equal(manifest.files.some(item => item.path.startsWith('tools/editor/')), false);
});
