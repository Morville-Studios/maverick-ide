import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {workspace} from '../../workspace.mjs'
import {openHub} from '../../../server.mjs'

function setup(){
  fs.mkdirSync('.artifacts',{recursive:true})
  const base=testFixtures.directory(path.resolve('.artifacts/workspace-'))
  const settings=path.join(base,'settings','recent.json')
  const folder=name=>{
    const root=path.join(base,name)
    fs.mkdirSync(root)
    return root
  }
  const {run}=workspace({settings})
  const create=(id='first')=>run({action:'create',root:folder('café '+id),options:{
    projectName:id,projectId:id,width:640,height:360,template:'visual-game',savePolicy:'manual',delivery:true
  }})
  const review=async project=>({...project,...await run({...project,action:'review'})})
  return {base,settings,folder,run,create,review}
}
test('hub persists ten canonical projects, relinks by ID and forgets without deleting',async()=>{
  const {run,settings,create,folder}=setup()
  let game
  for(const suffix of 'abcdefghijk')game=await create('sample-'+suffix)
  const restarted=workspace({settings})
  const {items}=await restarted.run({action:'list'})
  assert.equal(items.length,10)
  assert.equal(items[0].id,game.id)
  assert.equal(items[9].id,'sample-b')
  assert.equal(items[0].status,'Install required')
  const renamed=path.join(path.dirname(game.root),'moved')
  fs.renameSync(game.root,renamed)
  assert.match((await run({action:'list'})).items[0].status,/Missing/)
  await assert.rejects(run({...items[1],action:'relink',previous:game.root}),/same project/)
  const inspected=await run({action:'inspect',root:renamed})
  await run({...inspected,action:'relink',previous:game.root})
  assert.equal((await run({action:'list'})).items[0].root,renamed)
  await run({action:'forget',root:renamed})
  assert.equal((await run({action:'list'})).items.length,9)
  assert.equal((await run({action:'inspect',root:renamed})).id,game.id)
  await assert.rejects(run({action:'inspect',root:folder('empty')}))
  await assert.rejects(run({action:'inspect',root:'relative'}),/absolute/)
})
test('closed project lifecycle checks identity, source revisions, independent copy and recoverable deletion',async()=>{
  const {run,folder,create,review}=setup()
  const game=await create('first')
  const source=path.join(game.root,'src/game/PlayerOptions.ts')
  const read=file=>fs.readFileSync(file,'utf8')
  const dest=folder('fork')
  const stale=await review(game)
  fs.appendFileSync(source,'\n// owner edit\n')
  await assert.rejects(run({...stale,action:'saveAs',destination:dest,name:'second'}),/changed/)
  assert.deepEqual(fs.readdirSync(dest),[])
  const fork=await run({...await review(game),action:'saveAs',destination:dest,name:'second'})
  assert.equal(fork.id,'second')
  for(const relative of ['src/game/Startup.ts','vite.config.cjs']){
    const code=read(path.join(dest,relative))
    assert.match(code,/second-progress-v3/)
    assert.doesNotMatch(code,/first-progress-v3/)
  }
  for(const relative of ['src/game/PlayerOptions.ts','src/generated/registerProject.ts','tools/room-entry.js','vite.config.cjs']){
    assert.ok(read(path.join(dest,relative)).includes('second'),relative)
  }
  assert.ok(read(source).includes('first'))
  await assert.rejects(run({...await review(game),action:'backup',destination:dest}),/empty/)
  const backup=await run({...await review(game),action:'backup',destination:folder('backup')})
  const restored=await run({...await review(backup),action:'restore',destination:folder('restore')})
  assert.equal(restored.id,game.id)
  assert.equal(read(path.join(restored.root,'src/game/PlayerOptions.ts')),read(source))
  await assert.rejects(run({...await review(game),action:'trash',confirmation:'yes'}),/DELETE/)
  assert.ok(fs.existsSync(source))
  const trash=await run({...await review(game),action:'trash',confirmation:'DELETE '+game.root})
  assert.ok(!fs.existsSync(game.root))
  const recover=await run({action:'inspect',root:trash.root})
  const renamed=await run({...await review(recover),action:'rename',name:'recovered'})
  assert.equal((await run({action:'inspect',root:renamed.root})).id,'first')
})
test('hub rejects untrusted, stale and mismatched requests and detaches the exact session',async()=>{
  const {settings,create}=setup()
  const game=await create()
  const {root}=game
  let opened=0,closed=0,live
  const {run}=workspace({settings,openGame:async(_,options)=>{
    live=options.tabs
    opened++
    return {httpServer:{address:()=>({port:8888})},close:async()=>{closed++}}
  }})
  const request={...game,action:'open',trust:true}
  await assert.rejects(run({...request,trust:false}),/trust/)
  await assert.rejects(run(request),/Install/)
  const engine=path.join(root,'node_modules/@morvillestudios/maverick')
  fs.mkdirSync(engine,{recursive:true})
  const pkg=path.join(engine,'package.json')
  fs.writeFileSync(pkg,JSON.stringify({version:'1.0.0'}))
  await assert.rejects(run(request),/changed/)
  const inspect=()=>run({action:'inspect',root})
  await assert.rejects(run({...request,...await inspect()}),/mismatch/)
  assert.equal(opened,0)
  fs.writeFileSync(pkg,JSON.stringify({version:game.pin}))
  const current={...request,...await inspect()}
  const active=await run(current)
  const lease={action:'lease',root,session:active.session}
  assert.equal((await run(lease)).id,game.id)
  await assert.rejects(run({...lease,root:path.dirname(root)}),/revoked/)
  await assert.rejects(run(current),/close/)
  await assert.rejects(run({action:'close',session:'stale'}),/Stale/)
  assert.equal(closed,0)
  live.set('test',{page:'creation.html',time:Date.now()})
  const tabs=(await run({action:'list'})).active.tabs
  assert.deepEqual(tabs,['creation.html'])
  await assert.rejects(run({action:'close',session:active.session}),/Open Studio/)
  assert.equal(closed,0)
  await run({action:'close',session:active.session,confirmation:JSON.stringify(tabs)})
  assert.equal(closed,1)
  await assert.rejects(run(lease),/revoked/)
  const reopened=await run(current)
  await assert.rejects(run(lease),/revoked/)
  await run({action:'close',session:reopened.session})
})
test('hub accepts only same-origin JSON requests and serves the workspace',async t=>{
  const {settings}=setup()
  const hub=await openHub({settings})
  t.after(()=>hub.close())
  const origin='http://127.0.0.1:'+hub.httpServer.address().port
  const page=await fetch(origin)
  assert.match(await page.text(),/Recent projects/)
  const call=from=>fetch(origin+'/__workspace',{method:'POST',headers:{origin:from,
    'Content-Type':'application/json','X-Maverick-Hub':'1'},body:JSON.stringify({action:'list'})})
  assert.equal((await call('https://example.org')).status,403)
  assert.deepEqual(await (await call(origin)).json(),{items:[]})
})
test('scene review rejects same-file edits without rebasing and undo preserves a disjoint edit',async()=>{
  const {reviewSession}=await import('../../review.mjs')
  const {create}=setup()
  const game=await create('editable')
  const root=game.root
  const revision=()=>createHash('sha256').update(fs.readFileSync(path.join(root,'maverick.project.json'))).digest('hex')
  const {createHash}=await import('node:crypto')
  const review=reviewSession(root)
  const preview=()=>review.propose({projectId:game.id,operation:'translate',revision:revision(),scene:'starter',names:['hero'],dx:20,dy:10})
  const original=await preview()
  const scene=path.join(root,original.file)
  const data=JSON.parse(fs.readFileSync(scene))
  data.elements[0].pos.x+=2
  const edited=JSON.stringify(data,null,2)+'\n'
  fs.writeFileSync(scene,edited)
  assert.equal(revision(),original.revision)
  assert.throws(()=>review.apply({...original,approved:true}),/file changed/)
  assert.equal(fs.readFileSync(scene,'utf8'),edited)
  const proposed=await preview()
  assert.throws(()=>review.apply(proposed),/Approve/)
  const other=path.join(root,'src/content/scenes/title.scene.json')
  fs.appendFileSync(other,'\n')
  const separate=fs.readFileSync(other)
  const applied=review.apply({...proposed,approved:true})
  assert.equal(JSON.parse(fs.readFileSync(scene)).elements[0].pos.x,data.elements[0].pos.x+20)
  review.apply({...applied.undo,approved:true})
  assert.equal(fs.readFileSync(scene,'utf8'),edited)
  assert.deepEqual(fs.readFileSync(other),separate)
})
for(const legacy of ['1.0.0','1.1.0','1.2.1','1.3.0'])test(legacy+' migration preview leaves custom tools intact and requires explicit approval',async()=>{
  const {create,folder,run,review}=setup()
  const {root}=await create('legacy')
  const pkg=path.join(root,'package.json')
  const data=JSON.parse(fs.readFileSync(pkg))
  const engine='@morvillestudios/maverick'
  data.devDependencies[engine]=legacy
  fs.writeFileSync(pkg,JSON.stringify(data))
  const key='node_modules/'+engine
  const current=JSON.parse(fs.readFileSync('package-lock.json')).packages[key]
  const locked={lockfileVersion:3,packages:{'':data,[key]:{...current,version:legacy,bin:['1.2.1','1.3.0'].includes(legacy)?current.bin:{'maverick-deliver':'tools/desktop/deliver.mjs'},dev:true}}}
  fs.writeFileSync(path.join(root,'package-lock.json'),JSON.stringify(locked))
  const custom=path.join(root,'tools/project.cjs')
  fs.appendFileSync(custom,'\n// owner note\n')
  const game=await run({action:'inspect',root})
  const destination=folder('candidate')
  const details=await review(game)
  assert.ok(details.migration.tools.some(item=>item.key==='tools/project.cjs'))
  await assert.rejects(run({...details,action:'migrate',destination}),/approval/)
  assert.deepEqual(fs.readdirSync(destination),[])
  const migrated=await run({...await review(game),action:'migrate',destination,confirmation:'MIGRATE legacy 1.3.1'})
  assert.equal(migrated.locked,'1.3.1')
  assert.equal(migrated.pin,'1.3.1')
  assert.equal((await run({action:'inspect',root})).revision,game.revision)
  assert.deepEqual(fs.readFileSync(custom),fs.readFileSync(path.join(destination,'tools/project.cjs')))
})

test('reviewed sprite import is reversible and cannot remove an owner replacement',async()=>{
  const {reviewSession}=await import('../../review.mjs')
  const {createHash}=await import('node:crypto')
  const {create}=setup()
  const {root,id}=await create('signal')
  const hash=b=>createHash('sha256').update(b).digest('hex')
  const revision=hash(fs.readFileSync(path.join(root,'maverick.project.json')))
  const bytes=Buffer.from(JSON.parse(fs.readFileSync('tools/editor/new-project-template.json')).files.find(f=>f.path.endsWith('/marker.png')).base64,'base64')
  const review=reviewSession(root)
  const propose=()=>review.proposeAsset({projectId:id,revision,kind:'spritesheet',id:'flag',filename:'flag.png',
    content:bytes.toString('base64'),sha256:hash(bytes),license:'MIT fixture'})
  const apply=preview=>review.apply({...preview,approved:true})
  const first=apply(await propose())
  assert.equal(apply(first.undo).revision,revision)
  const next=apply(await propose())
  const asset=path.join(root,next.file)
  fs.appendFileSync(asset,'local edit')
  const owner=fs.readFileSync(asset)
  assert.throws(()=>apply(next.undo),/changed/)
  assert.deepEqual(fs.readFileSync(asset),owner)
})
