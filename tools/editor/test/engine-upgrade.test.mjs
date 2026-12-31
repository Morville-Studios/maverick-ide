import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {inventory,projectEngine} from '../engine-api.mjs'
import {tiledDocument} from '../tiled-preview.mjs'
import {renderWizardProject} from '../project-wizard-files.mjs'

const require=createRequire(import.meta.url)
const manifest=require('../new-project-template.json')
const engine='@morvillestudios/maverick'
const version=require('../../../package.json').dependencies[engine]

test('all project pins match the installed public module inventory',async()=>{
  const installed=projectEngine(fileURLToPath(new URL('../../../',import.meta.url)))
  const result=await inventory(installed)
  assert.equal(version,'1.3.1')
  assert.equal(result.version,version)
  assert.equal(result.modules.length,Object.keys(installed.manifest.exports).length)
  assert.ok(result.modules.every(m=>m.members.length))
  const production=result.modules.find(m=>m.specifier===engine+'/production')
  assert.equal(production.members.find(m=>m.name==='createGraphicsSession3D').typeOnly,false)
  for(const name of ['CharacterQuality3D','CharacterPreparation3D','deviceCharacter3D','chooseCharacter3D','StaticDetailCache3D','testDevice3D','batchScenery3D','validatePortrait3D','sweepAnimatedContact3D']) {
    assert.ok(production.members.some(m=>m.name===name&&!m.typeOnly),name)
  }
  const root=result.modules.find(m=>m.specifier===engine)
  for(const name of ['SaveManager','createSaveMenu','createSessionSaveMenu','GameAssetDelivery','FixedReplay','captureInputFrame','RuntimeDiagnostics','readGamePreferences','openSaveSession','FixedCadence']) assert.ok(root.members.some(m=>m.name===name&&!m.typeOnly),name)
  const analysis=result.modules.find(m=>m.specifier===engine+'/analysis')
  for(const name of ['benchmarkGame','draftGameRequirements','compareGameRequirements','inspectScenery3D','previewBudgets'])
    assert.ok(analysis.members.some(m=>m.name===name&&!m.typeOnly),name)
  for(const name of ['management','circus','kungfu']){
    const pkg=require('../../../fixtures/'+name+'/package.json')
    assert.equal(pkg.devDependencies?.[engine]??pkg.dependencies?.[engine],version)
  }
})

test('graphics and all-device options produce authored TypeScript with bounded touch zones',()=>{
  const options={projectName:'demo',projectId:'example',width:801,height:450,inputPreset:'all',profile:'quality'}
  const result=renderWizardProject(manifest,options)
  const content=path=>Buffer.from(result.files.find(f=>f.path===path).bytes).toString()
  assert.match(content('src/main.ts'),/profile: 'quality'.*storageKey: 'example'/)
  assert.match(content('src/game/InputPreset.ts'),/GameMouseButtons.left/)
  assert.match(content('src/game/InputPreset.ts'),/x: 400, y: 0, width: 401, height: 450/)
  assert.throws(()=>renderWizardProject(manifest,{...options,profile:'unknown'}),/profile/)
})

for(const orientation of ['hexagonal','staggered'])test(orientation+' editing preserves animation and source data',()=>{
  const input={type:'map',orientation,width:2,height:2,tilewidth:48,tileheight:48,
    staggeraxis:'y',staggerindex:'odd',hexsidelength:24,
    layers:[{type:'tilelayer',width:2,height:2,name:'sea',data:[1,2,0,1]},{type:'objectgroup',objects:[]}],
    tilesets:[{firstgid:1,tiles:[{id:0,animation:[{tileid:0,duration:100},{tileid:1,duration:100}]}]}]}
  const {map,layers,source,paint,undo}=tiledDocument(input)
  const point=map.tileToWorld(1,1)
  assert.deepEqual(map.worldToTile(point.x,point.y),{x:1,y:1})
  map.setAnimationTime(120)
  assert.equal(map.getDisplayTile('sea',0,0),2)
  assert.equal(map.getTile('sea',0,0),1)
  paint(layers[0],0,1,1)
  assert.equal(map.getDisplayTile('sea',0,1),2)
  assert.equal(source.layers[0].data[2],1)
  assert.equal(input.layers[0].data[2],0)
  undo()
  assert.deepEqual(source,input)
  assert.throws(()=>paint(layers[0],0,0,99),/Choose/)
})

import {inspectRoute} from '../room-navigation.mjs'
import {starterRoom,validateRoom} from '@morvillestudios/maverick/production'
import {RuntimeDiagnostics,FixedCadence} from '@morvillestudios/maverick'
import {attachDiagnostics} from '../play-inspector.mjs'

test('Room starter produces a checked game-owned scene and scoped graphics choices',()=>{
  const options={template:'room',projectName:'room-test',projectId:'demo',width:800,height:450,profile:'performance',backend:'webgl2'}
  const result=renderWizardProject(manifest,options)
  const read=path=>Buffer.from(result.files.find(f=>f.path===path).bytes).toString()
  validateRoom(JSON.parse(read('public/room.json')))
  const entry=read('tools/room-entry.js')
  assert.match(entry,/storageKey = 'demo-room'/)
  assert.match(entry,/backend: 'webgl2', profile: 'performance', initialResolution: 'high'/)
  assert.ok(entry.indexOf('readGamePreferences(storageKey)') < entry.indexOf('mountGameShell(host'))
  assert.throws(()=>renderWizardProject(manifest,{...options,backend:'bad'}),/backend/)
  assert.throws(()=>renderWizardProject(manifest,{...options,startupScene:'title'}),/directly/)
})

test('link inspection follows the engine reservation and does not mutate a room',()=>{
  const room=starterRoom()
  room.landscape=[{x:4,z:3,deck:1,y:3}]
  const original=structuredClone(room)
  const points=[{x:4,z:3,deck:0},{x:4,z:3,deck:1}]
  assert.deepEqual(inspectRoute(room,points).path,[])
  assert.equal(inspectRoute(room,points,'ladder').path.at(-1).link,'crossing')
  assert.deepEqual(inspectRoute(room,points,'ladder',true).path,[])
  assert.deepEqual(room,original)
})

test('optional detail cadence reduces scheduled updates while protected gameplay runs every tick',()=>{
  const cadence=new FixedCadence(1/60)
  const count=()=>{
    const result=[0,0]
    for(let tick=1;tick<=600;tick++){
      const work=cadence.plan(tick,[{id:'main',protected:true,rate:'quarter'},{id:'sparkle',rate:'quarter'}])
      work.forEach(({due},i)=>{if(due)result[i]++})
    }
    return result
  }
  assert.deepEqual(count(),[600,150])
  cadence.reset()
  assert.deepEqual(count(),[600,150])
})

test('Play connects built-in element timing and preserves game-owned diagnostics',()=>{
  const game={Elements:{}},scene={Elements:{diagnostics:new RuntimeDiagnostics()}}
  const meters=attachDiagnostics(game,[scene])
  game.Elements.diagnostics.time('draw','hero',()=>{})
  scene.Elements.diagnostics.time('script','npc',()=>{})
  assert.deepEqual(meters.snapshots().flatMap(m=>m.costs.map(c=>c.name)),['hero','npc'])
  meters.reset()
  assert.equal(scene.Elements.diagnostics.snapshot().costs[0].name,'npc')
  meters.dispose()
  assert.equal(game.Elements.diagnostics,undefined)
  assert.ok(scene.Elements.diagnostics)
})

test('1.3.1 services are optional, validate requirements and stay scoped to the game',()=>{
  const opts={projectName:'service-test',projectId:'island',width:640,height:360}
  const render=settings=>Object.fromEntries(renderWizardProject(manifest,{...opts,...settings}).files.map(f=>[f.path,Buffer.from(f.bytes).toString()]))
  const original=render({})
  const file='src/game/PlayerOptions.ts'
  assert.equal(original[file],undefined)
  assert.equal(original['tools/room-streams.json'],undefined)
  assert.doesNotMatch(original['tools/room-entry.js'],/CharacterStream3D/)
  const streaming=render({characterStreaming:true})
  assert.deepEqual(JSON.parse(streaming['tools/room-streams.json']),{version:1,actors:{}})
  assert.match(streaming['tools/room-entry.js'],/new CharacterStream3D/)
  assert.throws(()=>render({characterStreaming:1}),/Invalid player option/)
  assert.doesNotMatch(original['vite.config.cjs'],/startupManifest/)
  const requirements={version:1,profiles:[{profile:{mode:'pc',backend:'webgl2',width:1920,height:1080,hz:60},minimum:{cpu:'D',graphics:'D',memory:'E'}}]}
  const services=render({savePolicy:'manual',deviceScore:true,requirements,delivery:true,resolution:'low',staticDetail:true})
  assert.match(services[file],/new SaveManager\('island', 3\)/)
  assert.match(services[file],/manual: 3/)
  assert.match(services[file],/validateDeviceRequirements\(\{"version":1/)
  assert.match(services['src/game/MyGame.ts'],/initialResolution:'low'/)
  assert.doesNotMatch(services[file],/localStorage|dispatchEvent/)
  assert.match(services['vite.config.cjs'],/version.json/)
  assert.match(services['src/game/Detail.worker.ts'],/installStaticDetailWorker3D\(\)/)
  assert.match(services['src/game/Scenery.ts'],/batchScenery3D/)
  assert.match(render({savePolicy:'hardcore'})[file],/write: false, load: false, delete: false/)
  const checkpoint=render({savePolicy:'checkpoint'})
  assert.match(checkpoint[file],/kind:'checkpoint'/)
  assert.match(checkpoint['src/game/MyGame.ts'],/this\.checkpoint/)
  assert.throws(()=>render({deviceScore:true,requirements:{version:9}}))
  assert.throws(()=>render({resolution:'4k'}))
  assert.throws(()=>render({savePolicy:'manual',template:'room'}))
  assert.throws(()=>render({template:'room',portraits:{hero:{version:1,materials:{Face:{role:'invalid'}}}}}))
})

test('Room exports use engine quality planning and first-frame preparation',()=>{
  const {files}=renderWizardProject(manifest,{projectName:'room',projectId:'island',width:640,height:360,template:'room',
    maxHigh:1,maxShadows:3,actorCollisions:true,portraits:{hero:{version:1,materials:{Face:{role:'skin',moisture:0.5}}}}})
  const script=Buffer.from(files.find(f=>f.path==='tools/room-entry.js').bytes).toString()
  assert.match(script,/maxHigh:1, maxShadows:3/)
  assert.match(script,/new CharacterQuality3D/)
  assert.match(script,/preparation.first/)
  assert.match(script,/actorCollisions:true/)
  assert.match(script,/"moisture":0.5/)
})
