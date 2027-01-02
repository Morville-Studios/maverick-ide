import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test';
import {crc32} from 'node:zlib';
import { runInNewContext } from 'node:vm';
import { gameBuildConfig } from '../game-build-template.mjs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { renderWizardProject, writeWizardProject } from '../project-wizard-files.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(import.meta.url);
const { validate } = require('../../qa/project.cjs');
const manifest = JSON.parse(fs.readFileSync(path.join(repo, 'tools/editor/new-project-template.json'), 'utf8'));

test('production shader compaction preserves directives and skips game and dynamic shaders', () => {
  const [plugin] = runInNewContext(gameBuildConfig(), { module: {}, require }).plugins;
  assert.equal(plugin.apply, 'build');
  const id = '/node_modules/three/src/renderers/shaders/ShaderChunk/sample.glsl.js';
  const source = 'export default /* glsl */`\n  #ifdef USE_MAP\n  float/**/x, y; // note\n\n  #endif\n`;';
  assert.equal(plugin.transform(source, '/src/sample.glsl.js'), undefined);
  const compact = plugin.transform(source, id).code;
  assert.ok(compact.includes('`\n#ifdef USE_MAP\nfloat x,y;\n#endif\n`'));
  const dynamic = 'export default /* glsl */`\n  ${shader}\n`;';
  assert.equal(plugin.transform(dynamic, id).code, dynamic);
});

test('shader compaction preserves preprocessor boundaries and word separators', () => {
  const [plugin] = runInNewContext(gameBuildConfig(), { module: {}, require }).plugins;
  const input = 'export default /* glsl */`\n#define STEP(x) x [ 0 ]\nuniform  float weights [ 4 ];\nfloat f = ok ? weights [ 0 ] : 0.;\n`;';
  const {code} = plugin.transform(input, '/three/src/renderers/shaders/ShaderChunk/example.glsl.js');
  assert.ok(code.includes('#define STEP(x) x [ 0 ]\nuniform float weights[4];float f=ok?weights[0]:0.;\n`'));
});

test('production shaders retain Maverick material and animation replacement text', () => {
  const [plugin] = runInNewContext(gameBuildConfig(), { module: {}, require }).plugins;
  const engine = createRequire(require.resolve('@morvillestudios/maverick'));
  for (const [chunk, hook] of [
    ['ShaderLib/meshphysical', 'vec4 diffuseColor = vec4( diffuse, opacity );'],
    ['ShaderChunk/skinbase_vertex', 'getBoneMatrix( skinIndex.x )'],
    ['ShaderChunk/skinning_vertex', '( bindMatrixInverse * skinned ).xyz'],
    ['ShaderChunk/morphtarget_pars_vertex', 'uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];'],
    ['ShaderChunk/lights_physical_pars_fragment', 'BRDF_Lambert( material.diffuseColor )']
  ]) {
    const file = engine.resolve('three/src/renderers/shaders/' + chunk + '.glsl.js');
    const { code } = plugin.transform(fs.readFileSync(file, 'utf8'), file.replaceAll('\\', '/'));
    assert.ok(code.includes(hook), chunk + ' lost ' + hook);
  }
});

test('production chunk layout follows Room changes after project creation', t => {
  const root = temp(t);
  const [plugin] = runInNewContext(gameBuildConfig(), { module: {}, require }).plugins;
  const groups = () => plugin.config({ root }).build.rolldownOptions.output.codeSplitting.groups;
  const has = name => groups().some(group => group.name === name);
  assert.ok(has('three-shaders') && !has('three-webgl'));
  fs.mkdirSync(path.join(root, 'public'));
  const room = path.join(root, 'public', 'room.json');
  fs.writeFileSync(room, '{}');
  assert.ok(has('three-gpu') && has('gpu-backend') && has('three-webgl') && has('three-shaders'));
  fs.unlinkSync(room);
  assert.ok(has('three-shaders') && !has('three-webgl'));
});

function temp(t) {
  const root = testFixtures.directory(path.join(os.tmpdir(), 'maverick-wizard-'));
  t.after(() => {
    const safe = path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep);
    if (!safe) throw new Error(`Refusing to remove unexpected temp path: ${root}`);
    fs.rmSync(root, { recursive: true, force: true });
  });
  return root;
}

function directoryHandle(root, failName = null, onFailure = () => {}) {
  return {
    name: path.basename(root),
    async *entries() { for (const name of fs.readdirSync(root)) yield [name, null]; },
    async getDirectoryHandle(name, options = {}) {
      const target = path.join(root, name);
      if (options.create) fs.mkdirSync(target, { recursive: true });
      if (!fs.statSync(target).isDirectory()) throw new Error(`Not a directory: ${name}`);
      return directoryHandle(target, failName, onFailure);
    },
    async getFileHandle(name, options = {}) {
      const target = path.join(root, name);
      if (options.create && !fs.existsSync(target)) fs.writeFileSync(target, '');
      if (!fs.existsSync(target)) throw new Error(`Missing file: ${name}`);
      return { async createWritable() {
        return { async write(bytes) {
          if (name === failName) { onFailure(); throw new Error(`Simulated write failure: ${name}`); }
          fs.writeFileSync(target, bytes);
        }, async close() {} };
      } };
    },
    async removeEntry(name) {
      const target = path.join(root, name);
      if (fs.statSync(target).isDirectory()) fs.rmdirSync(target);
      else fs.unlinkSync(target);
    },
  };
}

// Hashes captured from the standalone headless CLI, without invoking wizard code.
// Update only alongside an intentional scaffold change. Each reference uses the
// same arguments as the corresponding scaffold.mjs call in these tests.
const cliDigests = require('./cli-scaffolds.json');
function assertCliParity(rendered) {
  // Verify the IDE overlays independently, then compare every other byte to the pinned CLI.
  const binding=rendered.files.find(file=>file.path==='tools/room-portraits.json')
  assert.deepEqual(JSON.parse(Buffer.from(binding.bytes)),{version:1,actors:{}})
  const adapter=rendered.files.find(file=>file.path==='tools/portrait-maps.js')
  assert.match(Buffer.from(adapter.bytes).toString(),/await assetHash/)
  const files = rendered.files.filter(file=>file!==binding&&file!==adapter).map(file => {
    if(file.path==='src/content/spritesheets/marker.png'){
      // The historical CLI reference has a bad IDAT checksum. Verify the repair,
      // then compare every other byte against the original reference.
      const bytes=Buffer.from(file.bytes)
      assert.equal(bytes.readUInt32BE(52),crc32(bytes.subarray(37,52)))
      bytes.writeUInt32BE(0xefbf9577,52)
      return {...file,bytes}
    }
    let content = Buffer.from(file.bytes).toString();
    if (file.path === 'package.json') {
      const version = require('../../../package.json').dependencies['@morvillestudios/maverick'];
      assert.equal(JSON.parse(content).devDependencies['@morvillestudios/maverick'], version);
      content = content.replace('"@morvillestudios/maverick": "' + version + '"', '"@morvillestudios/maverick": "0.16.0"');
    } else if (['README.md','AGENTS.md'].includes(file.path)) {
      const heading = file.path === 'README.md' ? 'First experiment' : 'Project checks';
      const split = content.lastIndexOf('\n## ' + heading + '\n');
      assert.ok(split > 0 && content.slice(split).includes('src/game/InputPreset.ts'));
      if (file.path === 'AGENTS.md') {
        assert.match(content, /Mandatory local verification and hosted CI/);
        assert.match(content, /Husky pre-commit/);
        const checks = content.slice(split);
        assert.match(checks, /AI-GUIDE\.md#morville-consumer-capability-brief/);
        assert.match(checks, /Avatarium manifest and physics sidecars/);
        assert.match(checks, /Cinemo deliveries/);
        // Verify the IDE's producer-feedback addition separately from the historical CLI.
        const [feedback] = content.match(/ Upstream feedback: [^\r\n]+/g) ?? [];
        assert.ok(feedback && content.indexOf(feedback) < split);
        assert.equal(createHash('sha256').update(feedback).digest('hex'),
          'da3040b839411831efc051ea6243bd1f001083d1e3dc9c3223086c03c2c51045');
        assert.match(checks,/evaluateOnly: true/);
        // The historical CLI predates the single-context guidance. Pin the
        // addition independently and keep the original scaffold hashes intact.
        const gpu = ' Use the documented GPU renderer for 2D and 3D; no legacy live Canvas 2D, separate presenters or per-frame cross-context copies. Migrate on explicit engine version upgrades rather than add compatibility shims.';
        assert.ok(content.includes('Keep a single game loop and canvas.' + gpu));
        // Check the shared owner instructions against their canonical text.
        // Only remove those exact paragraphs from the historical comparison.
        const rules = fs.readFileSync(new URL('../../../AGENTS.md', import.meta.url), 'utf8').replaceAll('\r','');
        const owner = ['Repository-first goals', 'Exclusive project ownership (owner directive)'].map(title => {
          const paragraph = rules.split('\n\n').find(part => part.startsWith('**' + title + ':** '));
          assert.ok(paragraph, title);
          return paragraph + '\n\n';
        }).join('');
        assert.ok(content.startsWith('# Maverick project instructions\n\n' + owner));
        content = content.slice(0,split).replace(owner,'').replace(feedback,'').replace(gpu,'');
      }
      content = content.slice(0,split);
    } else if (file.path === 'vite.config.cjs') {
      assert.match(content,/codeSplitting/);
      assert.doesNotMatch(content,/chunkSizeWarningLimit|onwarn|logLevel/);
      content = content.slice(content.indexOf('const { roomEntry }')).replace('[gameChunks, roomEntry()]','[roomEntry()]');
    } else if (file.path === 'tools/room-entry.js') {
      assert.match(content,/createGraphicsSession3D/);
      assert.match(content,/independentResolution: true/);
      content = manifest.files.find(entry=>entry.path===file.path).text;
    } else if (file.path === 'src/main.ts') {
      const settings = ", profile: 'balanced', independentResolution: true, accessibility: {}, storageKey: '" + rendered.projectId + "'";
      assert.ok(content.includes(settings));
      content = content.replace(settings, '');
    } else return file;
    return { path: file.path, bytes: Buffer.from(content) };
  }).map(file => [
    file.path, createHash('sha256').update(file.bytes).digest('hex'),
  ]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const digest = createHash('sha256').update(JSON.stringify(files)).digest('hex');
  assert.equal(digest, cliDigests[rendered.projectName], rendered.projectName + ' differs from the CLI');
}

test('project wizard manifest matches CLI scaffold and custom settings byte for byte', t => {
  const root = path.join(temp(t), 'wizard-parity');
  execFileSync(process.execPath, [path.join(repo, 'tools/qa/scaffold.mjs'), root, '--project-id', 'parity-id', '--width', '960', '--height', '540', '--base-path', '/games/wizard-parity/'], { cwd: repo });
  const rendered = renderWizardProject(manifest, { projectName: 'wizard-parity', projectId: 'parity-id', width: 960, height: 540, basePath: '/games/wizard-parity/' });
  assertCliParity(rendered);
  const paths = new Set(rendered.files.map(file => file.path));
  function walk(dir, relative = '') {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const next = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), next);
      else assert.ok(paths.delete(next), `Unexpected CLI file ${next}`);
    }
  }
  walk(root);
  assert.deepEqual([...paths], [], 'Wizard has extra files missing from CLI scaffold');
  for (const file of rendered.files) assert.deepEqual(Buffer.from(file.bytes), fs.readFileSync(path.join(root, file.path)), file.path);
  assert.equal(validate(root).index.projectId, 'parity-id');
  assert.match(JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).scripts.build, /--base=\/games\/wizard-parity\/$/);
});

test('wizard scene and startup choices match checked CLI projects', t => {
  for (const template of ['starter', 'blank', 'platformer', 'top-down', 'isometric', 'visual-game']) for (const startupScene of ['starter', 'title']) {
    const projectName = `preset-${template}-${startupScene}`, root = path.join(temp(t), projectName);
    const advanced = template === 'isometric', width = advanced ? 960 : 640, height = advanced ? 540 : 360;
    const extra = advanced ? ['--renderer', 'webgl2', '--input-preset', 'keyboard-gamepad'] : [];
    execFileSync(process.execPath, [path.join(repo, 'tools/qa/scaffold.mjs'), root, '--project-id', 'preset-game',
      '--template', template, '--startup-scene', startupScene, '--width', String(width), '--height', String(height), ...extra], { cwd: repo });
    const rendered = renderWizardProject(manifest, { projectName, projectId: 'preset-game', width, height, template, startupScene,
      ...(advanced ? { renderer: 'webgl2', inputPreset: 'keyboard-gamepad' } : {}) });
    assertCliParity(rendered);
    const expected = new Map(rendered.files.map(file => [file.path, Buffer.from(file.bytes)]));
    for (const entry of ['CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md']) {
      const contents = expected.get(entry)?.toString() ?? '';
      const link = contents.match(/\]\(([^)]+)\)/)?.[1];
      assert.ok(link, entry);
      assert.equal(path.posix.join(path.posix.dirname(entry), link), 'AGENTS.md');
    }
    const instructions = expected.get('AGENTS.md')?.toString() ?? '';
    assert.match(instructions, /First step for every task/);
    assert.match(instructions, /Do not duplicate engine behavior/);
    assert.match(instructions, /node_modules\/@morvillestudios\/maverick\/docs\/AI-GUIDE\.md/);
    assert.match(expected.get('README.md').toString(), /\[AGENTS\.md\]\(AGENTS\.md\)/);
    function walk(dir, relative = '') {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const next = relative ? `${relative}/${entry.name}` : entry.name;
        if (entry.isDirectory()) walk(path.join(dir, entry.name), next);
        else {
          assert.deepEqual(fs.readFileSync(path.join(dir, entry.name)), expected.get(next), `${template}/${startupScene}: ${next}`);
          expected.delete(next);
        }
      }
    }
    walk(root);
    assert.deepEqual([...expected.keys()], [], `${template}/${startupScene}: wizard-only files`);
    const checked = validate(root);
    assert.equal(checked.index.startupSceneId, startupScene);
    assert.ok(checked.index.resources.some(item => item.kind === 'scene' && item.id === 'starter'));
    if (startupScene === 'title') assert.ok(checked.index.resources.some(item => item.kind === 'scene' && item.id === 'title'));
    if (advanced) {
      assert.equal(checked.index.resources.find(item => item.kind === 'scene' && item.id === 'starter').mapId, 'ground');
      const data = JSON.parse(fs.readFileSync(path.join(root, 'src/content/maps/ground.map.json')));
      assert.deepEqual(data.origin, { x: 480, y: 190 });
      assert.equal(data.layers[0].data[16], 'stone');
      assert.equal(data.palette.find(tile => tile.id === 'stone').solid, true);
    }
    fs.writeFileSync(path.join(root, 'tsconfig.qa.json'), JSON.stringify({
      extends: './tsconfig.json',
      compilerOptions: { baseUrl: '.', paths: { '@morvillestudios/maverick': [path.join(repo, 'node_modules/@morvillestudios/maverick/dist/index.d.ts')] } },
    }));
    execFileSync(process.execPath, [path.join(repo, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.qa.json'], { cwd: root, stdio: 'pipe' });
  }
});

test('project wizard writes only an empty folder and rolls back a failed creation', async t => {
  const root = temp(t);
  const rendered = renderWizardProject(manifest, { projectName: 'wizard-game', projectId: 'wizard-game', width: 640, height: 360 });
  fs.writeFileSync(path.join(root, 'existing.txt'), 'keep');
  await assert.rejects(writeWizardProject(directoryHandle(root), rendered), /not empty/);
  assert.deepEqual(fs.readdirSync(root), ['existing.txt']);
  fs.unlinkSync(path.join(root, 'existing.txt'));
  let markerSeen = false;
  await assert.rejects(writeWizardProject(directoryHandle(root, 'MyGame.ts', () => { markerSeen = fs.existsSync(path.join(root, '.maverick-init-in-progress.json')); }), rendered), /Simulated write failure/);
  assert.equal(markerSeen, true, 'Interrupted creation must be visibly marked before all files are written');
  assert.deepEqual(fs.readdirSync(root), [], 'Failed creation must remove all files and empty folders it created');
  await writeWizardProject(directoryHandle(root), rendered);
  assert.equal(validate(root).index.projectId, 'wizard-game');
  assert.equal(fs.existsSync(path.join(root, '.maverick-init-in-progress.json')), false);
});

test('project wizard rejects unsafe names and viewport settings before writing', () => {
  assert.throws(() => renderWizardProject(manifest, { projectName: '../bad', projectId: 'safe', width: 640, height: 360 }), /Project name and ID/);
  assert.throws(() => renderWizardProject(manifest, { projectName: 'safe', projectId: 'safe', width: 0, height: 360 }), /Logical width/);
  assert.throws(() => renderWizardProject(manifest, { projectName: 'safe', projectId: 'safe', width: 640, height: 360, template: '../../bad' }), /Unsupported project starter/);
  assert.throws(() => renderWizardProject(manifest, { projectName: 'safe', projectId: 'safe', width: 640, height: 360, startupScene: 'missing' }), /Unsupported startup scene/);
  for (const basePath of ['../', '/games/../', '/games/demo', '/games/demo/;touch', 'https://example.com/']) {
    assert.throws(() => renderWizardProject(manifest, { projectName: 'safe', projectId: 'safe', width: 640, height: 360, basePath }), /Build base path/);
  }
});

test('Three.js wizard and CLI projects share the same entry and registry pins', t => {
  const name = 'native-game', root = path.join(temp(t), name);
  execFileSync(process.execPath, [path.join(repo, 'tools/qa/scaffold.mjs'), root,
    '--renderer', 'three', '--template', 'isometric', '--project-id', name]);
  const result = renderWizardProject(manifest, { projectName:name, projectId:name, renderer:'three',
    width:640, height:360, template:'isometric' });
  assertCliParity(result);
  for (const file of result.files) assert.deepEqual(Buffer.from(file.bytes), fs.readFileSync(path.join(root,file.path)),file.path);
  const config = JSON.parse(fs.readFileSync(path.join(root,'package.json')));
  assert.equal(config.devDependencies['@morvillestudios/maverick'], require('../../../node_modules/@morvillestudios/maverick/package.json').version);
  assert.deepEqual(Object.keys(config.devDependencies).filter(k=>k.startsWith('@morvillestudios/')), ['@morvillestudios/maverick']);
  assert.equal(fs.existsSync(path.join(root,'tools/editor')), false);
  assert.match(fs.readFileSync(path.join(root,'tools/room-entry.js'),'utf8'),/CharacterPreparation3D.*@morvillestudios\/maverick\/production/);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'src/game/MyGame.ts'),'utf8'),/renderer:|native2D:/);
  for (const renderer of [undefined, 'canvas2d', 'webgl2']) {
    const project = renderWizardProject(manifest, {projectName:name, projectId:name, renderer, width:640, height:360, template:'isometric'});
    assert.equal(project.renderer, 'three');
    assert.deepEqual(project.files, result.files);
  }
});
test('production plugin refuses editor, playtest and MCP code in the rendered graph',()=>{
  const [plugin]=runInNewContext(gameBuildConfig(),{module:{},require}).plugins
  const check=id=>plugin.generateBundle.call({error:message=>{throw Error(message)}},{},{main:{type:'chunk',modules:{[id]:{}}}})
  check('/game/src/main.ts')
  for(const id of ['C:\\game\\tools\\playtest.mjs','/game/tools/editor/debug.js','/game/.maverick-ide/replay.js','/game/node_modules/@modelcontextprotocol/sdk/server.js','/game/node_modules/@modelcontextprotocol/server/dist/index.mjs','/game/node_modules/@modelcontextprotocol/client/dist/index.mjs']){
    assert.throws(()=>check(id),/Development-only/)
  }
})

test('standalone build checks public files and handler references outside the module graph',()=>{
  const [plugin]=runInNewContext(gameBuildConfig(),{module:{},require}).plugins
  fs.mkdirSync('.artifacts',{recursive:true})
  const dir=testFixtures.directory(path.resolve('.artifacts/public-check-'))
  fs.writeFileSync(path.join(dir,'index.html'),'<main>Play</main>')
  plugin.writeBundle({dir})
  fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify({url:'/__maverick/ide/scenario'}))
  assert.throws(()=>plugin.writeBundle({dir}),/Development-only reference/)
  fs.writeFileSync(path.join(dir,'config.json'),'{}')
  fs.writeFileSync(path.join(dir,'playtest.mjs'),'export const contract={}')
  assert.throws(()=>plugin.writeBundle({dir}),/Development-only file/)
})

test('Room VR emits the installed headset integration only on opt-in',()=>{
  const base={template:'room',projectName:'test-room',projectId:'test-room',width:640,height:360}
  const files=options=>new Map(renderWizardProject(manifest,options).files.map(f=>[f.path,Buffer.from(f.bytes).toString()]))
  const desktop=files(base),vr=files({...base,roomVR:true})
  assert.equal(desktop.has('tools/room-vr.js'),false)
  assert.doesNotMatch(desktop.get('tools/room-entry.js'),/mountRoomVR|immersive/)
  assert.match(vr.get('tools/room-entry.js'),/mountRoomVR/)
  assert.match(vr.get('tools/room-entry.js'),/height:100vh;height:100dvh/)
  assert.match(vr.get('index.html'),/height:100vh;height:min\(100dvh/)
  assert.match(vr.get('tools/room-vr.js'),/@morvillestudios\/maverick\/xr/)
  assert.equal(vr.get('package.json'),desktop.get('package.json'))
  assert.throws(()=>files({...base,template:'blank',roomVR:true}),/Room starter/)
  assert.throws(()=>files({...base,roomVR:'yes'}),/Invalid player option/)
})
