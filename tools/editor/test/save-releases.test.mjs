import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import {SaveManager} from '@morvillestudios/maverick'
import {playerOptions} from '../player-options-template.mjs'

// The old outputs came from the archived 0.16.0 and 0.17.0 checkpoint
// generators with their own locked engines. See docs/SAVE-VERIFICATION-018.md.
const key='game:automatic:checkpoint'
const sceneOnly='{"version":1,"savedAt":"2026-12-29T12:16:34.418Z","data":{"scene":"starter"}}'
const inventory='{"version":3,"savedAt":"2026-12-29T12:16:35.390Z","data":{"scene":"starter","score":37,"items":["old-key","lantern"]}}'

// Keep the generated adapter entirely in memory, using the installed engine.
const source=playerOptions({projectId:'game',savePolicy:'checkpoint',resolution:'high'})
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
const resolved=js.replace("'@morvillestudios/maverick'",JSON.stringify(import.meta.resolve('@morvillestudios/maverick')))
const adapter=await import('data:text/javascript;base64,'+Buffer.from(resolved).toString('base64'))

function fixture(t,prior){
  const data=new Map([[key,prior],['other:automatic:checkpoint','unrelated'],['game:save:1','manual']])
  let full=false
  const storage={
    getItem:k=>data.get(k)??null,
    setItem(k,v){if(full)throw new Error('Storage full');data.set(k,v)},
    removeItem:k=>data.delete(k)
  }
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{value:{localStorage:storage},configurable:true})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'window',previous)
    else delete globalThis.window
  })
  const game={Scenes:{Current:{Id:'starter'},has:id=>id==='starter'}}
  const {checkpoint}=adapter.playerOptions(game)
  const slots=new SaveManager('game',3,storage).slots({...adapter.progressPolicy(game),checkpoint:true})
  return {game,data,checkpoint,load:()=>slots.load({kind:'checkpoint'}),setFull:value=>{full=value}}
}

for(const [release,prior,score,items] of [
  ['0.16.0',sceneOnly,0,[]],
  ['0.17.0',inventory,37,['old-key','lantern']]
]){
  test(release+' checkpoint survives startup and a failed write before successful recovery',t=>{
    const run=fixture(t,prior)
    const original=[...run.data]
    assert.equal(run.checkpoint(),true)
    assert.deepEqual(run.load().value.data,{scene:'starter',score,items})
    assert.deepEqual([...run.data],original)
    const progress=adapter.progressFor(run.game)
    progress.score=score+1
    progress.items=[...items,'treasure']
    run.setFull(true)
    assert.equal(run.checkpoint(),false)
    assert.deepEqual([...run.data],original)
    run.setFull(false)
    assert.equal(run.checkpoint(),true)
    const saved=JSON.parse(run.data.get(key))
    assert.equal(saved.version,3)
    assert.deepEqual(saved.data,{scene:'starter',score:score+1,items:[...items,'treasure']})
    assert.deepEqual([...run.data].slice(1),original.slice(1))
    const next=adapter.playerOptions({Scenes:run.game.Scenes})
    assert.equal(next.checkpoint(),true)
    assert.deepEqual(run.load().value.data,saved.data)
  })
}

for(const [problem,record] of [
  ['corrupt','{broken'],
  ['future schema',JSON.stringify({...JSON.parse(inventory),version:4})],
  ['retired scene',sceneOnly.replace('starter','removed')]
]){
  test('automatic checkpoints never replace a '+problem+' record',t=>{
    const run=fixture(t,record)
    assert.equal(run.load().ok,false)
    assert.equal(run.checkpoint(),false)
    assert.equal(run.checkpoint(),false)
    assert.equal(run.data.get(key),record)
  })
}
