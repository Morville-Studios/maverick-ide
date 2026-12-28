if (location.pathname.startsWith('/tools/editor/')) document.querySelector('header').hidden = false;
import { validateWizardOptions, renderWizardProject, writeWizardProject } from './project-wizard-files.mjs';
import { openManagedProject } from './managed-project.mjs';

const $ = id => document.getElementById(id);
if(location.pathname==='/new-project.html'){
  $('hub').hidden=false
  $('path-field').hidden=false
  $('destination').oninput=()=>{$('create').textContent=$('destination').value?'Create in selected folder':'Choose Empty Folder and Create'}
}
function syncStarter() {
  const room = $('template').value === 'room';
  $('character-controls').hidden = !room;
  $('save-policy').disabled = room;
  $('room-options').hidden = !room;
  for (const id of ['startup-scene','input-preset','width','height']) $(id).disabled = room;
}
$('template').onchange = syncStarter;
syncStarter();
let idEdited = false;
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function slug(value) { return value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, 'game-'); }
$('project-id').addEventListener('input', () => { idEdited = true; });
$('project-name').addEventListener('input', () => { if (!idEdited) $('project-id').value = slug($('project-name').value); });
$('create').addEventListener('click', async () => {
  $('create').disabled = true;
  $('next').hidden = true;
  status('');
  try {
    const room = $('template').value === 'room';
    const options = {
      characterStreaming:$('character-streaming').checked, staticDetail:$('static-detail').checked, resolution:$('resolution').value, delivery:$('delivery').checked, deviceScore:$('device-score').checked,
      requirements:$('requirements').value.trim()?JSON.parse($('requirements').value):undefined,
      portraits:room && $('portraits').value.trim()?JSON.parse($('portraits').value):{},
      savePolicy:room?'none':$('save-policy').value, actorCollisions:room && $('actor-collisions').checked,
      maxHigh:Number($('max-high').value),maxShadows:Number($('max-shadows').value),
      backend: $('room-options').hidden ? 'auto' : $('backend').value, profile: $('profile').value, projectName: $('project-name').value.trim(), projectId: $('project-id').value.trim(), width: Number($('width').value), height: Number($('height').value), template: $('template').value, inputPreset: $('input-preset').value, startupScene: $('startup-scene').disabled ? 'starter' : $('startup-scene').value, basePath: $('base-path').value.trim() };
    validateWizardOptions(options);
    if(!$('path-field').hidden && $('destination').value){
      const {request}=await import('./hub-client.js')
      const result=await request('create',{root:$('destination').value,options})
      $('next').hidden=false
      $('folder-name').textContent=result.root
      status('Created '+result.id+'. Install dependencies and open it from Recent projects.')
      return
    }
    // A network wait can consume the browser's transient user activation.
    if (!window.showDirectoryPicker) throw new Error('Local folder creation needs a supported browser on localhost or HTTPS. Try Edge or Chrome.');
    const directory = await window.showDirectoryPicker({ mode: 'readwrite' });
    if (directory.name !== options.projectName) throw new Error(`Choose or create an empty folder named “${options.projectName}” so its path matches the project name.`);
    const response = await fetch('./new-project-template.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Project template could not load (${response.status}).`);
    const rendered = renderWizardProject(await response.json(), options);
    status(`Creating ${options.projectId} in the empty folder “${directory.name}”…`);
    await writeWizardProject(directory, rendered);
    const reopened = await openManagedProject(directory);
    if (reopened.index.projectId !== options.projectId) throw new Error('Created project did not reopen with the requested ID.');
    $('next').hidden = false;
    $('folder-name').textContent = directory.name;
    status(`Created and reopened ${options.projectId}. Open a terminal in “${directory.name}” and run the commands below.`);
  } catch (error) {
    if (error?.name !== 'AbortError') status(error.message.includes('create-maverick') ? error.message : `${error.message} If folder access is unavailable, use the create-maverick instructions below.`, true);
  } finally { $('create').disabled = false; }
});
