// Command-line entry for the same wizard used by the browser and QA.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { renderWizardProject } from '../editor/project-wizard-files.mjs';

const flags = ['room-vr','project-id', 'width', 'height', 'template', 'renderer', 'input-preset', 'startup-scene', 'base-path', 'profile', 'backend', 'resolution', 'save-policy', 'device-score', 'delivery', 'max-high', 'max-shadows', 'actor-collisions', 'requirements', 'portraits', 'static-detail','character-streaming'];
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(flags.map(name => [name, { type: 'string' }])),
});
if (positionals.length !== 1) throw Error('Expected one empty project directory.');
const root = path.resolve(positionals[0]);
const projectName = path.basename(root);
const manifest = JSON.parse(fs.readFileSync(new URL('../editor/new-project-template.json', import.meta.url), 'utf8'));
const rendered = renderWizardProject(manifest, {
  projectName, projectId: values['project-id'] ?? projectName,
  width: Number(values.width ?? 640), height: Number(values.height ?? 360),
  resolution:values.resolution,savePolicy:values['save-policy'],
  roomVR:values['room-vr']==='true',characterStreaming:values['character-streaming']==='true',staticDetail:values['static-detail']==='true',delivery:values.delivery==='true',deviceScore:values['device-score']==='true',
  requirements:values.requirements && JSON.parse(values.requirements), portraits:values.portraits && JSON.parse(values.portraits),
  maxHigh:Number(values['max-high']??2),maxShadows:Number(values['max-shadows']??4),actorCollisions:values['actor-collisions']==='true',
  backend: values.backend, profile: values.profile, renderer: values.renderer, template: values.template, inputPreset: values['input-preset'],
  startupScene: values['startup-scene'], basePath: values['base-path'],
});
fs.mkdirSync(root, { recursive: true });
if (fs.readdirSync(root).length) throw Error('Project directory must be empty.');
for (const directory of rendered.directories) fs.mkdirSync(path.join(root, directory), { recursive: true });
for (const { path: file, bytes } of rendered.files) {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes, { flag: 'wx' });
}
