import {roomVRSource} from './room-vr-template.mjs'
import {portraitMapsSource} from './portrait-maps-template.mjs'
import { gameBuildConfig } from './game-build-template.mjs';
import { roomPlayer } from './room-player-template.mjs';
import { playerOptions, deliveryPlugin, startupSource, scenerySource } from './player-options-template.mjs';
import * as production from '@morvillestudios/maverick/production';
const manifestPath = 'tools/editor/new-project-template.json';
const markerPath = '.maverick-init-in-progress.json';
const idPattern = /^[a-z][a-z0-9-]*$/;
const encoder = new TextEncoder();

function fail(message) { throw new Error(message); }
function json(value) { return JSON.stringify(value, null, 2) + '\n'; }
function requireReplacement(source, from, to, label) {
  if (!source.includes(from)) fail(`Project template is stale: ${label} is missing.`);
  return source.replaceAll(from, to);
}
function decodeBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}
function safeRelative(relative) {
  return typeof relative === 'string' && relative && !relative.includes('\\') &&
    relative.split('/').every(part => part && part !== '.' && part !== '..' && !/[:\0]/.test(part));
}

export function validateWizardOptions(options) {
  const { roomVR=false, characterStreaming=false, staticDetail=false, portraits={}, resolution='high', savePolicy='none', deviceScore=false, delivery=false, requirements, actorCollisions=false, maxHigh=2, maxShadows=4 } = options ?? {};
  const { backend = 'auto', profile = 'balanced', projectName, projectId, width, height, template = 'starter', renderer = 'three', inputPreset = 'keyboard', startupScene = 'starter', basePath = './' } = options ?? {};
  if (roomVR && template!=='room') fail('VR entry requires the Room starter.');
  if (!['low','medium','high'].includes(resolution)) fail('Choose a resolution.');
  if (!['none','manual','checkpoint','hardcore'].includes(savePolicy) || template==='room' && savePolicy!=='none') fail('Scene saves require a 2D project.');
  if (![roomVR,deviceScore,delivery,actorCollisions,characterStreaming,staticDetail].every(v=>typeof v==='boolean')) fail('Invalid player option.');
  if (![maxHigh,maxShadows].every(v=>Number.isInteger(v)&&v>=0&&v<=128)) fail('Use character limits from 0 to 128.');
  if (!portraits || typeof portraits!=='object' || Array.isArray(portraits)) fail('Portraits must be keyed by actor ID.');
  for (const [id,portrait] of Object.entries(portraits)) {
    if (!idPattern.test(id) || template!=='room') fail('Use a Room actor ID for portraits.');
    const validate = Reflect.get(production,'validatePortrait3D');
    if (!validate) fail('Launch the IDE without a project to validate 1.1 portraits.');
    validate(portrait);
  }
  if (requirements !== undefined) {
    if (!deviceScore) fail('Enable Device Score before adding measured requirements.');
    const validate = Reflect.get(production,'validateDeviceRequirements');
    if (!validate) fail('Launch the IDE without a project to validate 1.1 requirements.');
    validate(requirements);
  }
  if (!['auto','webgl2','webgpu'].includes(backend)) fail('Unsupported Room backend.');
  if (template === 'room' && startupScene !== 'starter') fail('The 3D room starts directly in the game.');
  if (!['performance', 'balanced', 'quality'].includes(profile)) fail('Unsupported graphics profile.');
  if (!idPattern.test(projectName) || !idPattern.test(projectId)) fail('Project name and ID must start with a lowercase letter and contain only lowercase letters, digits or hyphens.');
  if (![width, height].every(value => Number.isSafeInteger(value) && value >= 64 && value <= 4096)) fail('Logical width and height must be whole pixels from 64 to 4096.');
  if (!['room', 'starter', 'blank', 'platformer', 'top-down', 'isometric', 'visual-game'].includes(template)) fail('Unsupported project starter template.');
  if (!['starter', 'title'].includes(startupScene)) fail('Unsupported startup scene.');
  if (!['canvas2d', 'webgl2', 'three'].includes(renderer)) fail('Unsupported renderer.');
  if (!['keyboard', 'keyboard-gamepad', 'all'].includes(inputPreset)) fail('Unsupported input preset.');
  if (!/^(?:\.\/|\/(?:[a-zA-Z0-9._~-]+\/)*)$/.test(basePath) ||
      basePath.startsWith('/') && basePath.split('/').some(part => part === '.' || part === '..')) fail('Build base path must be ./, /, or an absolute URL path ending in /.');
  return { roomVR, characterStreaming, staticDetail, portraits, resolution, savePolicy, deviceScore, delivery, requirements, actorCollisions, maxHigh, maxShadows, backend, profile, projectName, projectId, width, height, template, renderer, inputPreset, startupScene, basePath };
}

/** Render the generated CLI scaffold for browser folder creation. */
export function renderWizardProject(manifest, options) {
  const config = validateWizardOptions(options);
  const player = config.savePolicy!=='none' || config.delivery || config.deviceScore || config.resolution!=='high';
  const { backend, profile, projectName, projectId, width, height, template, renderer, inputPreset, startupScene, basePath } = config;
  if (manifest?.schemaVersion !== 1 || manifest.baseName !== 'wizard-template' || manifest.baseId !== 'wizard-template' || !Array.isArray(manifest.files) || !Array.isArray(manifest.directories)) fail('Unsupported project wizard template.');
  const entries = new Map(manifest.files.map(entry => [entry.path, entry]));
  if (entries.size !== manifest.files.length) fail('Duplicate wizard template path.');
  if (template === 'room') {
    if (entries.has('public/room.json')) fail('Room already exists in template.');
    entries.set('public/room.json',{path:'public/room.json',text:json(production.starterRoom())});
  } else if (template !== 'starter' || startupScene !== 'starter') {
    const variant = manifest.variants?.[`${template}:${startupScene}`];
    if (!variant || !Array.isArray(variant.writes) || !Array.isArray(variant.deletes)) fail(`Missing wizard variant ${template}:${startupScene}.`);
    for (const relative of variant.deletes) {
      if (!safeRelative(relative) || !entries.delete(relative)) fail(`Invalid wizard preset deletion: ${String(relative)}`);
    }
    for (const entry of variant.writes) {
      if (!safeRelative(entry?.path) || entries.has(entry.path) && variant.deletes.includes(entry.path)) fail(`Invalid wizard preset write: ${String(entry?.path)}`);
      entries.set(entry.path, entry);
    }
  }
  entries.set('tools/portrait-maps.js',{path:'tools/portrait-maps.js',text:portraitMapsSource})
  entries.set('tools/room-portraits.json',{path:'tools/room-portraits.json',text:json({version:1,actors:{}})})
  if (config.roomVR) entries.set('tools/room-vr.js',{path:'tools/room-vr.js',text:roomVRSource})
  if (config.characterStreaming) {
    const path='tools/room-streams.json'
    entries.set(path,{path,text:json({version:1,actors:{}})})
  }
  if (config.staticDetail) {
    const worker = "import {installStaticDetailWorker3D} from '@morvillestudios/maverick/production'\ninstallStaticDetailWorker3D()\n";
    for (const [path,text] of [['src/game/Detail.worker.ts',worker],['src/game/Scenery.ts',scenerySource]]) {
      entries.set(path,{path,text});
    }
  }
  if (config.delivery) entries.set('src/game/Startup.ts',{path:'src/game/Startup.ts',text:startupSource(projectId)})
  if (player) entries.set('src/game/PlayerOptions.ts',{path:'src/game/PlayerOptions.ts',text:playerOptions(config)});
  const paths = new Set();
  const files = Array.from(entries.values()).map(entry => {
    const relative = entry?.path;
    if (!safeRelative(relative) || paths.has(relative.toLowerCase())) fail(`Invalid or duplicate wizard file path: ${String(relative)}`);
    paths.add(relative.toLowerCase());
    if (typeof entry.base64 === 'string') return { path: relative, bytes: decodeBase64(entry.base64) };
    if (typeof entry.text !== 'string') fail(`Missing wizard file contents: ${relative}`);
    let content = entry.text;
    if (relative === 'maverick.project.json') {
      const data = JSON.parse(content); data.projectId = projectId; content = json(data);
    } else if (relative === 'package.json') {
      const data = JSON.parse(content); data.name = projectName;
      data.scripts.build = requireReplacement(data.scripts.build, 'vite build --base=./', `vite build --base=${basePath}`, relative);
      if (basePath !== './') data.scripts.preview = `vite preview --base=${basePath}`;
      content = json(data);
    } else if (relative === 'src/generated/registerProject.ts' && template === 'visual-game') {
      content = requireReplacement(content, JSON.stringify(manifest.baseId), JSON.stringify(projectId), relative);
    } else if (relative === 'vite.config.cjs') {
      content = gameBuildConfig(content);
      if (config.delivery) content = deliveryPlugin(projectId) + content.replace('[gameChunks,', '[gameChunks, startupManifest,');
    } else if (config.characterStreaming && relative === 'tools/room-files.cjs') {
      content=requireReplacement(content,'for(const {sha256} of room.assets){',`const models=new Map(room.assets.map(asset=>[asset.sha256,asset]))
      const bindings=JSON.parse(fs.readFileSync(location(root,'tools','room-streams.json')))
      const {deviceCharacter3D}=await import('@morvillestudios/maverick/production')
      for(const [id,binding] of Object.entries(bindings.actors)){
        if(!room.actors.some(a=>a.id===id&&a.asset===binding.asset))throw Error('Review stale character binding '+id)
        const pack=deviceCharacter3D(binding.build,binding.project,binding.revision,binding.member)
        for(const entry of pack.costs){
          const data=fs.readFileSync(model(root,entry.sha256))
          if(data.length!==entry.bytes||digest(data)!==entry.sha256)throw Error('Changed tier '+entry.file)
          models.set(entry.sha256,entry)
        }
      }
      for(const {sha256} of models.values()){`,relative)
    } else if (relative === 'tools/room-entry.js') {
      content = roomPlayer(projectId,profile,backend,config,player);
    } else if (relative === 'src/main.ts') {
      content = requireReplacement(content, 'shell: { title: document.title }',
        "shell: { title: document.title, profile: '" + profile + "', independentResolution: true, accessibility: {}, storageKey: '" + projectId + "' }", relative);
      if (player) content=content.replace(/    game\.mount\(root, .*deferStart.*;/,'    game.mountMaverickPlayer(root);')
    } else if (relative === 'src/game/MyGame.ts') {
      if (player) {
        const method = `  mountMaverickPlayer(root: HTMLElement) {
    const player = playerOptions(this);
    this.mount(root, {deferStart:true, shell:{...player.shell, title:document.title, profile:'${profile}', initialResolution:'${config.resolution}', independentResolution:true, accessibility:{}, storageKey:'${projectId}'}});
${config.savePolicy==='checkpoint'?'    this.checkpoint = player.checkpoint;':''}
  }

`
        content = "import { playerOptions } from './PlayerOptions';\n"+requireReplacement(content,'  managedLaunch = false;',method+'  managedLaunch = false;',relative);
      }
      if (config.savePolicy==='checkpoint') {
        // Scenes without preload assets have no bundle in the loading plan.
        content = "import project from '../../maverick.project.json';\n" + requireReplacement(content,
          '  managedLaunch = false;', '  checkpoint?: () => boolean;\n  managedLaunch = false;',relative);
        content = requireReplacement(content, '    const managed = this as', `    for (const {kind, id} of project.resources) {
      if (kind !== 'scene' || !this.Scenes.has(id)) continue;
      const scene = this.Scenes.get(id);
      const enter = scene.onEnter.bind(scene);
      scene.onEnter = game => {
        enter(game);
        if (this.checkpoint && !this.checkpoint()) console.warn("Scene checkpoint unavailable");
      };
    }
    const managed = this as`,relative);
      }
      content = requireReplacement(content, 'width: 640, height: 360', `width: ${width}, height: ${height}`, relative);
    } else if (relative === 'src/game/InputPreset.ts' && inputPreset !== 'keyboard') {
      if (inputPreset === 'all') {
        content = requireReplacement(content, 'import type { Game }', 'import { GameMouseButtons, type Game }', relative);
        content = requireReplacement(content, " | 'keyboard-gamepad'", " | 'keyboard-gamepad' | 'all'", relative);
        content = requireReplacement(content, "inputPreset === 'keyboard-gamepad'", "inputPreset !== 'keyboard'", relative);
        const half = Math.floor(width / 2);
        for (const [action,x,w] of [['jump',half,width-half],['confirm',0,half]]) {
          const key = "game.Input.bindAction('" + action + "', pad ? [";
          const pointer = (action === 'jump' ? '{ mouseButton: GameMouseButtons.left }, ' : '') +
            '{ touchRect: { x: '+x+', y: 0, width: '+w+', height: '+height+' } }, ';
          content = requireReplacement(content, key, key + pointer, relative);
        }
      }
      content = requireReplacement(content, "= 'keyboard';", `= '${inputPreset}';`, relative);
    } else if (relative === 'src/content/maps/ground.map.json') {
      const data = JSON.parse(content);
      data.origin = { x: Math.floor(width / 2), y: Math.max(44, Math.floor(height / 2) - 80) };
      content = json(data);
    } else if (relative === 'index.html') {
      if (template === 'room') content = content.replace('height:min(100dvh', 'height:100vh;height:min(100dvh')
      content = requireReplacement(content, `<title>${manifest.baseName} — Maverick</title>`, `<title>${projectName} — Maverick</title>`, relative);
    } else if (relative === 'AGENTS.md') {
      content += '\n## Project checks\n\nFor each requirement, first read the Morville consumer capability brief in the installed AI guide (or the [current Maverick producer guide](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md#morville-consumer-capability-brief)). Inspect the actual Avatarium manifest and physics sidecars, collision bindings, motion/LOD exports or Cinemo deliveries where relevant. Identify the producer capability, exact API/asset/version and the game-specific decisions that remain. Do not invent a local replacement for delivered shared functionality. Record verified gaps for the owning product.\n\nUse ordinary TypeScript or JavaScript. Inspect src/main.ts and src/game/InputPreset.ts before changing controls or graphics. Check the installed declarations for each import. Treat backend recovery, simulation authority and save migration as explicit game decisions. See the [feature lessons](https://github.com/Morville-Studios/maverick/blob/master/docs/TRAINING.md).\n';
      content += "\n## Mandatory local verification and hosted CI\n\nApply the shared `ai-sdlc-audit` skill at the next safe checkpoint. Node projects must use an installed Husky pre-commit gate (equivalent native hook for non-Node projects) running fast, fail-closed lint/type/unit checks. Preserve existing gates when migrating; verify fresh setup and failing-check rejection. Run GPU/WebGL/WebGPU, rendering, visual/playback/physics qualification, device and heavy performance/integration suites locally on controlled hardware, with revision-specific evidence before release. GitHub-hosted CI is limited to lightweight portable build/unit/type/lint, security and package checks. Audit actual workflow call chains; split mixed checks without losing local coverage. Do not use hosted software GPUs to qualify visuals, bypass hooks, or claim unrun tests passed. Keep the existing active goal and release gates; remediate missing hooks and inappropriate hosted jobs within the approved SDLC scope.\n";
    } else if (relative === 'README.md') {
      content = requireReplacement(content, `# ${manifest.baseName}\n`, `# ${projectName}\n`, relative);
      content += '\n## First experiment\n\nStart in src/game/InputPreset.ts. Change a key binding and test the action in the browser. Adjust the graphics menu in src/main.ts. The default starter uses WebGL2. Choose a resolution independently of the graphics profile.\n\nTry [the playable examples](https://maverick.morvillestudios.com/examples.html), [input lesson](https://maverick.morvillestudios.com/08-input-controls.html) and [feature guide](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md).\n';
    }
    if (relative === 'AGENTS.md' || relative === 'README.md') {
      content += '\n## Room startup\n\nWhen public/room.json exists, tools/room-entry.js takes over from src/main.ts. Edit the room in Room Studio and actor input in src/game/RoomBehavior.ts. WASD moves a player actor. Press R to recover graphics. Use the Graphics menu to select Auto, WebGPU or WebGL2. Cinematic shading and emitters require WebGL2.\n';
      content += '\n## Maverick 1.3.1 player services\n\nRead the [1.3 handoff](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-130.md). For intermediate joint checks on a ready viewport, use view.render(frame, { evaluateOnly: true }), verify ready status and readPose immediately. Keep the full scene. Draw the final visible frame normally before picking or capture. Leave float32Blend off during gameplay. For VR use the [shared session manager](https://github.com/Morville-Studios/maverick/blob/master/docs/XR-SESSION.md) and keep game input and checkpoints separate. For shared save slots review openSaveSession and createSessionSaveMenu before explicit migration.\n\nInspect installed declarations and the upstream docs/HANDOFF-120.md. Use Game.beginReplay with captureInputFrame and RuntimeDiagnostics.beginTick for development checks. Inspect session.last on failure. Use GameAssetDelivery for verified startup content and repair. Deploy version.json last. Device Score is an opt-in hardware test. Use maverick-check benchmark, limits, compare and audit on trusted plans. Draft provisional requirements from ordinary gameplay with independent calibration using @morvillestudios/maverick/analysis. Never promote a debugging run to hardware evidence. When present, src/game/PlayerOptions.ts owns player services. Scene saves restart a scene. Extend their validation, snapshots and migrations for game-specific progress. Never use player saves for editor data. Use openSaveSession for concurrent saves, Room snapshots between flat Room updates, and GameAssetDelivery revisions only with an independent launcher. For Room use CharacterQuality3D, CharacterPreparation3D and authored portrait maps. Prefer deviceCharacter3D and chooseCharacter3D for verified device packs. Use StaticDetailCache3D only in a worker for eligible untextured props. Keep the original asset.\n';
      if (config.roomVR) content += '\nRoom VR uses WebGL2. On HTTPS or localhost choose Enter VR, move with either thumbstick, use a trigger to jump and press the menu control to return to desktop. Center the sticks and release triggers after a system overlay. If permission is denied or tracking times out, retry Enter VR. Exiting keeps the current game and checkpoint. Add data-room-vr-cue to a short status label to show it in the scene. Test your camera position, controls and comfort on a physical device.\n';
      if (config.characterStreaming) content += '\nUse Room Studio to preview approved tiers and bind streams to saved actors. Keep the original model for fallback and review costs including the fallback.\n';
      if (config.staticDetail) content += '\nUse prepareScenery from src/game/Scenery.ts on eligible meshes. Batch only immutable cells and dispose batches before editing. Allow module workers under your hosting policy.\n';
      if (template === 'room') content = content.replace(/## First experiment[^]*?Try \[the playable/, '## First experiment\n\nOpen public/room.json and change the beacon spin. Reload to check the result.\n\nTry [the playable');
    }
    return { path: relative, bytes: encoder.encode(content) };
  });
  if (paths.has(manifestPath) || paths.has(markerPath)) fail('Wizard manifest contains a reserved file path.');
  for (const directory of manifest.directories) {
    if (!safeRelative(directory)) fail(`Invalid wizard directory: ${String(directory)}`);
  }
  return { files, directories: manifest.directories, projectId, projectName, template, renderer: 'three', inputPreset, startupScene, basePath };
}

async function parentHandle(root, relative, create, createdDirectories) {
  const parts = relative.split('/');
  let current = root, prefix = '';
  for (const part of parts.slice(0, -1)) {
    prefix = prefix ? `${prefix}/${part}` : part;
    current = await current.getDirectoryHandle(part, { create });
    if (create && !createdDirectories.includes(prefix)) createdDirectories.push(prefix);
  }
  return { parent: current, name: parts.at(-1) };
}

/** Initializes only an empty user-granted folder and removes created files on ordinary failures. */
export async function writeWizardProject(directory, rendered) {
  if (!directory || typeof directory.entries !== 'function') fail('Choose a writable local folder in a supported browser.');
  for await (const [name] of directory.entries()) fail(`Folder is not empty (${name}); choose an empty folder. An interrupted Maverick creation is marked by ${markerPath}.`);
  const createdDirectories = [], createdFiles = [];
  const write = async (relative, bytes) => {
    const { parent, name } = await parentHandle(directory, relative, true, createdDirectories);
    const file = await parent.getFileHandle(name, { create: true });
    createdFiles.push(relative);
    const writable = await file.createWritable();
    try { await writable.write(bytes); await writable.close(); }
    catch (error) { try { await writable.abort?.(); } catch { /* Rollback reports removal failure if the file stays locked. */ } throw error; }
  };
  try {
    await write(markerPath, encoder.encode(json({ schemaVersion: 1, projectId: rendered.projectId, files: rendered.files.map(item => item.path) })));
    for (const file of rendered.files) await write(file.path, file.bytes);
    for (const relative of rendered.directories) await parentHandle(directory, `${relative}/.empty`, true, createdDirectories);
    await directory.removeEntry(markerPath);
  } catch (error) {
    const failures = [];
    for (const relative of createdFiles.reverse()) {
      try { const { parent, name } = await parentHandle(directory, relative, false, []); await parent.removeEntry(name); }
      catch (cleanupError) { failures.push(`${relative}: ${cleanupError.message}`); }
    }
    for (const relative of createdDirectories.reverse()) {
      try { const { parent, name } = await parentHandle(directory, relative, false, []); await parent.removeEntry(name); }
      catch { /* A nonempty directory remains visible after a failed rollback. */ }
    }
    fail(`Project creation failed: ${error.message}${failures.length ? `; rollback incomplete: ${failures.join(', ')}` : ''}`);
  }
}
