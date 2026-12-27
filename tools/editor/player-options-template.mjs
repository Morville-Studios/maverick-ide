// Optional modules stay out of projects that do not use them.
export function playerOptions({projectId,savePolicy,deviceScore,delivery,requirements,resolution}) {
  const slots = savePolicy !== 'none'
  return `import type { Game, GameShellOptions } from '@morvillestudios/maverick'
${slots ? "import { SaveManager, createSaveMenu } from '@morvillestudios/maverick'" : ''}
${delivery ? "import { GameAssetDelivery } from '@morvillestudios/maverick'" : ''}
${deviceScore ? "import { testDevice3D, describeDevice, validateDeviceRequirements } from '@morvillestudios/maverick/production'" : ''}

// Keep player progress separate from the editor. The example restores scene
// entry only. Extend Progress, validation and migrations together for your game.
export function playerOptions(game?: Game) {
  const shell: GameShellOptions = {}
  let checkpoint = () => false
${slots ? `  if (game) {
    type Progress = { scene: string }
    const validate = (v: unknown): v is Progress => !!v && typeof v === 'object' &&
      'scene' in v && typeof v.scene === 'string' && game.Scenes.has(v.scene)
    const manager = new SaveManager('${projectId}', 1)
    const slots = manager.slots({validate, ${savePolicy==='manual'?'manual: 3, confirmOverwrite: true, confirmDelete: true':savePolicy==='checkpoint'?'checkpoint: true':'write: false, load: false, delete: false'}})
    const capture = () => ({ scene: game.Scenes.Current?.Id ?? '' })
    ${savePolicy==='hardcore' ? 'shell.controls = {save:false,load:false}' : `shell.saves = createSaveMenu(slots, capture, progress => {
      void game.Scenes.loadTo(progress.scene,game).ready.catch(error => console.error('Restore scene',error))
    })`}
    ${savePolicy==='checkpoint' ? `const slot = { kind:'checkpoint' } as const
    let firstEntry = true
    checkpoint = () => {
      // Leave a previous run available to Load when the startup scene opens.
      const previous = slots.load(slot)
      const preserve = firstEntry && previous.ok
      firstEntry = false
      if (preserve) return true
      if (!previous.ok && previous.reason !== 'missing') return false
      return slots.save(slot,capture()).ok
    }` : ''}
  }` : ''}
${deviceScore ? `  const requirements = ${requirements ? 'validateDeviceRequirements('+JSON.stringify(requirements)+')' : 'undefined'}
  shell.deviceScore = { async run(signal,progress) {
    const resume = game && !game.IsPaused
    if (resume) game.pause()
    try { return describeDevice(await testDevice3D({signal,progress}),requirements) }
    finally { if (resume && game.IsPaused) game.pause() }
  }}` : ''}
${delivery ? `  const version = document.querySelector<HTMLMetaElement>('meta[name="game-build"]')?.content
  if (version) {
    const delivery = new GameAssetDelivery({gameId:'${projectId}', currentVersion:version, requireManifest:true})
    shell.repair = () => delivery.apply({repair:true, checkpoint: () =>
      window.confirm('Repair and reload? Unsaved progress will be lost.') && ${savePolicy==='checkpoint'?'(!game || checkpoint())':'true'}})
    window.addEventListener('pagehide',e=>{ if(!e.persisted) delivery.dispose() })
  }` : ''}
  return {shell, checkpoint:()=>checkpoint()}
}
${resolution !== 'high' ? `
// Use the shell's own selector so render settings and persistence agree.
export function initialResolution(root: HTMLElement, storageKey: string) {
  try {
    if (JSON.parse(localStorage.getItem('maverick.graphics.'+storageKey) || '{}')?.scale != null) return
  } catch { return }
  const control = root.querySelector<HTMLSelectElement>('select[aria-label="Render scale"]')
  if (control) {
    control.value = '${resolution==='low'?'0.65':'0.8'}'
    control.dispatchEvent(new Event('change'))
  }
}` : ''}`
}

// Hash only the HTML entry and initial resources, never all future stages.
export function deliveryPlugin(id) {
  return `let gameRoot;
const startupManifest = {
  name: 'game-startup-manifest',
  apply: 'build',
  configResolved(config) { gameRoot = config.root; },
  generateBundle: { order: 'post', handler(_, bundle) {
    const hash = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
    const entry = bundle['index.html'];
    const html = String(entry.source);
    const files = Object.values(bundle).filter(f => f !== entry && html.includes(f.fileName));
    const startup = files.map(f => ({url:f.fileName,sha256:hash(f.type==='chunk'?f.code:f.source)}));
    // Public files are copied outside the Rollup bundle. Use the scaffold's
    // guarded path so replacing only a Room changes the deployment version.
    const roomFile = require('./tools/room-files.cjs').roomPath(gameRoot);
    const fs = require('node:fs');
    if (fs.existsSync(roomFile)) startup.push({url:'room.json', sha256:hash(fs.readFileSync(roomFile))});
    const version = hash(html + JSON.stringify(startup));
    entry.source = html.replace('</head>', '<meta name="game-build" content="'+version+'"></head>');
    startup.unshift({url:'index.html',sha256:hash(entry.source)});
    this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({gameId:'${id}',version,startup})});
  }}
};
`
}

export const scenerySource = `// Only supply immutable cells and eligible plain, closed, indexed meshes.
import {batchScenery3D, StaticDetailCache3D} from '@morvillestudios/maverick/production'

export function prepareScenery() {
  const cache = new StaticDetailCache3D(() => new Worker(new URL('./Detail.worker.ts', import.meta.url), {type:'module'}))
  return {
    batch: batchScenery3D,
    async detail(mesh: Parameters<typeof cache.prepare>[0], signal: AbortSignal) {
      try {
        return await cache.prepare(mesh, {keep:0.5, signal})
      } catch (error) {
        if (signal.aborted) throw error
        console.warn('Keep original geometry', error)
        return undefined
      }
    },
    clear: () => cache.clear()
  }
}
// Prefer authored LODs. Retain original geometry and transforms. Dispose
// generated levels and call batch.dispose() before editing the source cell.
`;
