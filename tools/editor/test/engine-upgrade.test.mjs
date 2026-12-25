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
  assert.equal(version,'1.0.0')
  assert.equal(result.version,version)
  assert.equal(result.modules.length,Object.keys(installed.manifest.exports).length)
  assert.ok(result.modules.every(m=>m.members.length))
  const production=result.modules.find(m=>m.specifier===engine+'/production')
  assert.equal(production.members.find(m=>m.name==='createGraphicsSession3D').typeOnly,false)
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
