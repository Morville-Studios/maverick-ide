// Optional modules stay out of projects that do not use them.
export function playerOptions({projectId,savePolicy,deviceScore,delivery,requirements,resolution}) {
  const slots = savePolicy !== 'none'
  return `import type { Game, GameShellOptions } from '@morvillestudios/maverick'
${slots ? "import { SaveManager, createSaveMenu } from '@morvillestudios/maverick'" : ''}
${delivery ? "import { GameAssetDelivery } from '@morvillestudios/maverick'" : ''}
${deviceScore ? "import { testDevice3D, describeDevice, validateDeviceRequirements } from '@morvillestudios/maverick/production'" : ''}

${slots ? `// Game-owned progress. Gameplay can update progressFor(game) directly.
// Version 1 stored scene only. Version 2 added score. Version 3 adds items.
type Progress = { scene: string; score: number; items: string[] }
const runs = new WeakMap<Game, Omit<Progress,'scene'>>()
export function progressFor(game: Game) {
  let current = runs.get(game)
  if (!current) {
    current = {score:0,items:[]}
    runs.set(game,current)
  }
  return current
}
export function progressPolicy(game: Game) {
  const validate = (v: unknown): v is Progress => {
    if (!v || typeof v !== 'object') return false
    const p = v as Partial<Progress>
    return typeof p.scene === 'string' && game.Scenes.has(p.scene) &&
      typeof p.score === 'number' && Number.isSafeInteger(p.score) && p.score >= 0 &&
      Array.isArray(p.items) && p.items.length <= 256 &&
      p.items.every(id=>typeof id==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(id))
  }
  const migrations = {
    1: (old:Record<string,unknown>) => ({scene:old.scene,score:0}),
    2: (old:Record<string,unknown>) => ({scene:old.scene,score:old.score,items:[]})
  }
  return {validate,migrations}
}` : ''}
export function playerOptions(game?: Game) {
  const shell: GameShellOptions = {}
  let checkpoint = () => false
${slots ? `  if (game) {
    const manager = new SaveManager('${projectId}', 3)
    const slots = manager.slots<Progress>({...progressPolicy(game), ${savePolicy==='manual'?'manual: 3, confirmOverwrite: true, confirmDelete: true':savePolicy==='checkpoint'?'checkpoint: true':'write: false, load: false, delete: false'}})
    const capture = () => ({ scene: game.Scenes.Current?.Id ?? '', ...structuredClone(progressFor(game)) })
    ${savePolicy==='hardcore' ? 'shell.controls = {save:false,load:false}' : `shell.saves = createSaveMenu(slots, capture, progress => {
      const current = progressFor(game)
      const previous = structuredClone(current)
      Object.assign(current,{score:progress.score,items:[...progress.items]})
      try {
        void game.Scenes.loadTo(progress.scene,game).ready.catch(error => {
          Object.assign(current,previous)
          console.error('Restore scene',error)
        })
      } catch (error) {
        Object.assign(current,previous)
        throw error
      }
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
`
}

// For an independently hosted launcher. Keep the bytes from one activation
// together. The regular web page uses the shell's online repair flow.
export function startupSource(id) {
  return `import { GameAssetDelivery, type GameRevisionChange } from '@morvillestudios/maverick'

export function startup(versionUrl: string, checkpoint: GameRevisionChange['checkpoint']) {
  const compatibility = '${id}-progress-v3'
  const delivery = new GameAssetDelivery({
    gameId:'${id}', currentVersion:'launcher', versionUrl, requireManifest:true
  })
  const current = () => delivery.currentRevision(compatibility)
  const install = (signal?: AbortSignal) => delivery.installRevision({compatibility, checkpoint, signal})
  return {
    current,
    async open(signal?: AbortSignal) {
      return (await current()) ?? install(signal)
    },
    install,
    rollback: (signal?: AbortSignal) => delivery.rollbackRevision({compatibility, checkpoint, signal}),
    dispose: () => delivery.dispose()
  }
}
`
}

// Hash the HTML entry, static dependencies and initial Room assets.
export function deliveryPlugin(id) {
  return `let gameRoot;
const startupManifest = {
  name: 'game-startup-manifest',
  apply: 'build',
  configResolved(config) { gameRoot = config.root; },
  buildStart() {
    this.emitFile({type:'chunk',id:require('node:path').join(gameRoot,'src/game/Startup.ts'),
      fileName:'startup.js',preserveSignature:'strict'});
  },
  generateBundle: { order: 'post', handler(_, bundle) {
    const hash = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
    const entry = bundle['index.html'];
    const html = String(entry.source);
    const files = new Set(Object.values(bundle).filter(f => f !== entry &&
      (html.includes(f.fileName) || f.fileName.startsWith('models/') || f.fileName.startsWith('assets/loading-mark-'))));
    for (const file of files) if (file.type === 'chunk') {
      for (const name of [...file.imports,...(file.referencedFiles ?? [])]) if (bundle[name]) files.add(bundle[name]);
    }
    const startup = Array.from(files,f => ({url:f.fileName,sha256:hash(f.type==='chunk'?f.code:f.source)}));
    // Public files are copied outside the Rollup bundle. Use the scaffold's
    // guarded path so replacing only a Room changes the deployment version.
    const roomFile = require('./tools/room-files.cjs').roomPath(gameRoot);
    const fs = require('node:fs');
    if (fs.existsSync(roomFile)) startup.push({url:'room.json', sha256:hash(fs.readFileSync(roomFile))});
    const version = hash(html + JSON.stringify(startup));
    entry.source = html.replace('</head>', '<meta name="game-build" content="'+version+'"></head>');
    startup.unshift({url:'index.html',sha256:hash(entry.source)});
    if (startup.length > 128) this.error('Keep at most 128 startup files. Load later scenes on demand.');
    this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({gameId:'${id}',compatibility:'${id}-progress-v3',version,startup})});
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
