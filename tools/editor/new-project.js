if (location.pathname.startsWith('/tools/editor/')) document.querySelector('header').hidden = false;
import { validateWizardOptions, renderWizardProject, writeWizardProject } from './project-wizard-files.mjs';
import { openManagedProject } from './managed-project.mjs';

const $ = id => document.getElementById(id);
let pickedFolder = null;
function pickFolder() {
  if (!window.showDirectoryPicker) throw new Error('Local folder creation needs a supported browser on localhost or HTTPS. Try Edge or Chrome.');
  return window.showDirectoryPicker({ mode: 'readwrite' });
}
function busy(value) {
  for (const id of ['create', 'browse', 'destination']) $(id).disabled = value;
}
if(location.pathname==='/new-project.html'){
  $('hub').hidden=false
  $('path-field').hidden=false
  const help = $('folder-help').textContent;
  $('destination').oninput = () => {
    pickedFolder = null;
    $('folder-help').textContent = help;
    $('create').textContent = $('destination').value ? 'Create in selected folder' : 'Choose Empty Folder and Create';
    $('next').hidden = true;
    status('');
  };
  $('browse').onclick = async () => {
    busy(true);
    try {
      const folder = await pickFolder();
      pickedFolder = folder;
      $('destination').value = folder.name;
      $('folder-help').textContent = 'Selected in browser. The full path is private. Type an absolute path instead to add this project to Recents.';
      $('create').textContent = 'Create in selected folder';
      $('next').hidden = true;
      status('');
    } catch (error) {
      if (error.name !== 'AbortError') status(error.message + ' You can also enter an absolute path.', true);
    } finally {
      busy(false);
      $('browse').focus();
    }
  };
}
function syncStarter() {
  const room = $('template').value === 'room';
  $('character-controls').hidden = !room;
  $('save-policy').disabled = room;
  $('room-options').hidden = !room;
  $('vr-option').hidden = !room;
  $('backend').disabled = room && $('room-vr').checked;
  for (const id of ['startup-scene','input-preset','width','height']) $(id).disabled = room;
}
$('room-vr').onchange = syncStarter;
$('template').onchange = syncStarter;
syncStarter();
let idEdited = false;
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function slug(value) { return value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, 'game-'); }
$('project-id').addEventListener('input', () => { idEdited = true; });
$('project-name').addEventListener('input', () => { if (!idEdited) $('project-id').value = slug($('project-name').value); });
$('create').addEventListener('click', async () => {
  busy(true);
  $('next').hidden = true;
  status('');
  try {
    const room = $('template').value === 'room';
    const options = {
      roomVR:room && $('room-vr').checked, characterStreaming:$('character-streaming').checked, staticDetail:$('static-detail').checked, resolution:$('resolution').value, delivery:$('delivery').checked, deviceScore:$('device-score').checked,
      requirements:$('requirements').value.trim()?JSON.parse($('requirements').value):undefined,
      portraits:room && $('portraits').value.trim()?JSON.parse($('portraits').value):{},
      savePolicy:room?'none':$('save-policy').value, actorCollisions:room && $('actor-collisions').checked,
      maxHigh:Number($('max-high').value),maxShadows:Number($('max-shadows').value),
      backend: $('room-options').hidden ? 'auto' : $('backend').value, profile: $('profile').value, projectName: $('project-name').value.trim(), projectId: $('project-id').value.trim(), width: Number($('width').value), height: Number($('height').value), template: $('template').value, inputPreset: $('input-preset').value, startupScene: $('startup-scene').disabled ? 'starter' : $('startup-scene').value, basePath: $('base-path').value.trim() };
    validateWizardOptions(options);
    if(!pickedFolder && !$('path-field').hidden && $('destination').value){
      const {request}=await import('./hub-client.js')
      const result=await request('create',{root:$('destination').value,options})
      $('next').hidden=false
      $('folder-name').textContent=result.root
      status('Created '+result.id+'. Install dependencies and open it from Recent projects.')
      return
    }
    // A network wait can consume the browser's transient user activation.
    const directory = pickedFolder ?? await pickFolder();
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
  } finally { busy(false); }
});
