import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const engine = '@morvillestudios/maverick';
const key = 'node_modules/' + engine;
const repo = fileURLToPath(new URL('../../', import.meta.url));
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));

export function npm(args, cwd) {
  const cli = process.env.npm_execpath;
  if (!cli?.endsWith('.js')) throw new Error('Run the journey through its npm script.');
  try {
    return execFileSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  } catch (error) {
    if (error.stdout) process.stderr.write(error.stdout);
    throw error;
  }
}

// Exercise an independent game install with the same engine version as the IDE.
export function installRuntime(root) {
  const { version } = json(path.join(repo, key, 'package.json'));
  const archive = process.env.MAVERICK_ARCHIVE && path.resolve(process.env.MAVERICK_ARCHIVE);
  const offline = process.argv.includes('--offline') || process.env.MAVERICK_JOURNEY_OFFLINE === '1';
  const manifest = json(path.join(root, 'package.json'));
  assert.equal(manifest.devDependencies?.[engine] ?? manifest.dependencies?.[engine], version);
  npm(['install', ...(offline ? ['--offline'] : []), '--ignore-scripts', '--no-audit', '--no-fund',
    ...(archive ? ['--save-dev', '--save-exact', archive] : [])], root);
  const installed = json(path.join(root, 'package-lock.json')).packages[key];
  assert.equal(installed.version, version);
  assert.ok(!installed.link && installed.integrity);
  if (!archive) assert.equal(installed.integrity, json(path.join(repo, 'package-lock.json')).packages[key].integrity);
  if (archive) {
    const hash = createHash('sha512').update(fs.readFileSync(archive)).digest('base64');
    assert.equal(installed.integrity, 'sha512-' + hash);
  }
  const dir = path.join(root, key);
  assert.equal(fs.realpathSync(dir), path.join(fs.realpathSync(root), key));
  assert.equal(json(path.join(dir, 'package.json')).name, engine);
}
