import {temporaryScope} from './temporary.mjs'
// Regenerate the offline wizard from an explicit, unpacked headless CLI artifact.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const repo=fileURLToPath(new URL('../../',import.meta.url))
const artifacts=path.join(repo,'.artifacts')
if(!process.argv[2])throw Error('Pass the path to the unpacked create-maverick CLI entry')
const cli=path.resolve(process.argv[2])
fs.mkdirSync(artifacts,{recursive:true})
const temporary=temporaryScope()
try {
const root=path.join(temporary.directory(path.join(artifacts,'wizard-')),'wizard-template')
execFileSync(process.execPath,[cli,root,'--project-id','wizard-template'],{stdio:'inherit'})
const engine='@morvillestudios/maverick'
const readPackage=dir=>JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'))
const pin=readPackage(repo).dependencies[engine]
if(readPackage(root).devDependencies?.[engine]!==pin)throw Error('Choose a CLI artifact pinned to '+engine+'@'+pin)
const files = [], directories = [];
const binary = relative => /\.(?:png|wav)$/.test(relative);
function walk(dir, relative = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) { directories.push(next); walk(path.join(dir, entry.name), next); }
    else if (next !== 'tools/editor/new-project-template.json') {
      const bytes = fs.readFileSync(path.join(dir, entry.name));
      files.push(binary(next) ? { path: next, base64: bytes.toString('base64') } : { path: next, text: bytes.toString('utf8') });
    }
  }
}
walk(root);
function listFiles(dir, relative = '', result = new Map()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) listFiles(path.join(dir, entry.name), next, result);
    else if (next !== 'tools/editor/new-project-template.json') result.set(next, fs.readFileSync(path.join(dir, entry.name)));
  }
  return result;
}
const base = listFiles(root), variants = {};
for (const template of ['starter', 'blank', 'platformer', 'top-down', 'isometric', 'visual-game']) for (const startupScene of ['starter', 'title']) {
  if (template === 'starter' && startupScene === 'starter') continue;
  const variantRoot = path.join(temporary.directory(path.join(artifacts, `wizard-${template}-${startupScene}-`)), 'wizard-template');
  execFileSync(process.execPath, [cli, variantRoot,
    '--project-id', 'wizard-template', '--template', template, '--startup-scene', startupScene], { cwd: repo, stdio: 'pipe' });
  const variant = listFiles(variantRoot), writes = [];
  for (const [relative, bytes] of variant) if (!base.get(relative)?.equals(bytes)) {
    writes.push(binary(relative) ? { path: relative, base64: bytes.toString('base64') } : { path: relative, text: bytes.toString('utf8') });
  }
  const deletes = [...base.keys()].filter(relative => !variant.has(relative));
  variants[`${template}:${startupScene}`] = { writes: writes.sort((a, b) => a.path.localeCompare(b.path)), deletes: deletes.sort() };
}
const source = JSON.stringify({ schemaVersion: 1, baseName: 'wizard-template', baseId: 'wizard-template', directories, files, variants }, null, 2) + '\n';
if(files.some(f=>f.path.startsWith('tools/editor/')))throw Error('Expected a headless starter')
fs.writeFileSync(path.join(repo,'tools/editor/new-project-template.json'),source)
} finally { temporary.dispose() }
