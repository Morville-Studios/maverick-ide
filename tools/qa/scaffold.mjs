// Command-line entry for the same wizard used by the browser and QA.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { renderWizardProject } from '../editor/project-wizard-files.mjs';

const flags = ['project-id', 'width', 'height', 'template', 'renderer', 'input-preset', 'startup-scene', 'base-path', 'profile'];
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
  profile: values.profile, renderer: values.renderer, template: values.template, inputPreset: values['input-preset'],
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
