import {temporaryScope} from './temporary.mjs'
import {gameBuildConfig} from '../editor/game-build-template.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const pilot = process.argv[2];
if (!['circus', 'kungfu', 'management'].includes(pilot)) throw new Error('Pass circus, kungfu or management.');
const repo = path.resolve('.');
const source = path.join(repo, 'fixtures', pilot);
fs.mkdirSync(path.join(repo, '.artifacts'), { recursive: true });
const temporary=temporaryScope()
try {
const root = path.join(temporary.directory(path.join(repo, '.artifacts', `ide-packed-${pilot}-`)), 'game');
fs.mkdirSync(root, { recursive: true });
for (const name of ['src', 'index.html', 'package.json', 'tsconfig.json', 'maverick.project.json']) {
  fs.cpSync(path.join(source, name), path.join(root, name), { recursive: true });
}
if (pilot === 'circus') {
  fs.copyFileSync(path.join(source, 'maverick-logo.png'), path.join(root, 'maverick-logo.png'));
  fs.writeFileSync(path.join(root, 'maverick.esm.js'), "export * from '@morvillestudios/maverick';\n");
  fs.copyFileSync(path.join(source, 'maverick.esm.d.ts'), path.join(root, 'maverick.esm.d.ts'));
}
fs.mkdirSync(path.join(root, 'tools'), { recursive: true });
fs.writeFileSync(path.join(root,'vite.config.cjs'),gameBuildConfig(),{flag:'wx'})
const manifest=JSON.parse(fs.readFileSync('tools/editor/new-project-template.json','utf8'))
for (const file of manifest.files.filter(f=>/^tools\/project[\w-]*\.cjs$/.test(f.path))) {
  fs.writeFileSync(path.join(root,file.path),file.text)
}
const require = createRequire(import.meta.url);
const { validate } = require(path.join(root,'tools/project.cjs'));
const checked = validate(root);
assert.equal(checked.index.schemaVersion, pilot === 'management' ? 6 : 5);
{
  installRuntime(root)
  assert.ok(!fs.existsSync(path.join(root,'tools/editor')))
  if(process.env.MAVERICK_QA_PORTABLE==='1'){
    npm(['run','build'],root)
    assert.ok(fs.existsSync(path.join(root,'dist/index.html')))
  }else{
    const flags = typeof WebSocket === 'undefined' ? ['--experimental-websocket'] : [];
    execFileSync(process.execPath, [...flags, 'tools/qa/browser-editor-journey.mjs', root], { cwd: repo, stdio: 'inherit' });
  }
}
console.log(JSON.stringify({ pilot, root, resources: checked.index.resources.length }, null, 2));
} finally { temporary.dispose() }
