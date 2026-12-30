import {temporaryScope} from './temporary.mjs'
// Launch the 99-stage fixture in a disposable development origin. No game saves.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {createServer} from 'vite'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {playerSession} from './player-session.mjs'

async function exercise({Game,InputManager,captureInputFrame,FixedReplay},rules){
  const setup={entry:rules.contract.entries[97],seed:42,values:{level:8,coins:12,item:'key',quest:true}}
  const initial=()=>rules.start(setup)
  const source=new InputManager()
  for(const action of rules.contract.actions)source.bindAction(action,[action])
  const tape=new FixedReplay(1/60,initial())
  const expected=initial()
  for(let tick=1;tick<=600;tick++){
    const action=({1:'spawn',2:'battle',137:'open-gate',138:'despawn'})[tick]??'right'
    source.setKeyState(action,true)
    source.update()
    const frame=captureInputFrame(source,[])
    tape.record(frame)
    rules.step(expected,frame)
    tape.checkpoint(expected)
    source.setKeyState(action,false)
    source.update()
  }
  const {frames}=tape.snapshot()
  const mismatch=tape.verify((state,input,dt,tick)=>{
    rules.step(state,input,dt,tick)
    if(tick===136)state.gate=false
  })
  class Training extends Game{
    state=initial()
    onReady(){for(const action of rules.contract.actions)this.Input.bindAction(action,[action])}
    onUpdate(){rules.step(this.state,captureInputFrame(this.Input,[]))}
    onDisengaged(){}
    onDraw(){this.Viewport.clear()}
  }
  const host=document.querySelector('main')
  const game=new Training({name:'Exercise',viewport:{fps:60,width:320,height:180}})
  try{
    const canvas=game.mount(host)
    game.pause()
    const trial=game.beginReplay(frames)
    canvas.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))
    const lost=trial.next()
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    const restored=trial.next()
    const first=trial.next()
    trial.cancel()
    const cancelled=trial.next()
    game.state=initial()
    const full=game.beginReplay(frames)
    while(!full.closed){
      const result=full.next()
      if(result.status!=='completed')throw Error(JSON.stringify(result))
    }
    const finish=structuredClone(game.state)
    game.state=tape.seek(136,rules.step)
    const resume=game.beginReplay(frames.slice(136))
    while(!resume.closed){
      const result=resume.next()
      if(result.status!=='completed')throw Error(JSON.stringify(result))
    }
    const resumed=structuredClone(game.state)
    game.pause()
    game.Input.setKeyState('right',true)
    game.step(1/60)
    return {stages:rules.contract.entries.length,expected,finish,resumed,lost,restored,first,cancelled,
      ordinaryX:game.state.x,replaying:game.IsReplaying,mismatch:mismatch.mismatch}
  }finally{game.unmount()}
}

fs.mkdirSync('.artifacts',{recursive:true})
const temporary=temporaryScope()
try {
const root=temporary.directory(path.resolve('.artifacts/replay-browser-'))
fs.copyFileSync('tools/qa/scenario-fixture.mjs',path.join(root,'rules.mjs'))
fs.writeFileSync(path.join(root,'index.html'),`<!DOCTYPE html><main></main><script type="module">
import * as engine from '@morvillestudios/maverick'
import * as rules from './rules.mjs'
window.exercise=()=> (${exercise.toString()})(engine,rules)
</script>`)
const server=await createServer({root,configFile:false,server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await browserSession(editorBrowser)
  const {send,evaluate,errors}=playerSession(browser)
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.httpServer.address().port+'/'})
  for(let i=0;i<300&&!await evaluate("typeof window.exercise==='function'");i++)await wait(100)
  assert.deepEqual(errors,[])
  const result=await evaluate('exercise()')
  assert.equal(result.stages,99)
  for(const step of [result.lost,result.restored]){
    assert.equal(step.reason,'recovery')
    assert.equal(step.consumed,false)
    assert.equal(step.tick,0)
  }
  assert.equal(result.first.tick,1)
  assert.equal(result.cancelled.reason,'cancelled')
  assert.equal(result.expected.gate,true)
  assert.deepEqual(result.finish,result.expected)
  assert.deepEqual(result.resumed,result.expected)
  assert.equal(result.mismatch.from,137)
  assert.equal(result.mismatch.to,137)
  assert.equal(result.replaying,false)
  assert.equal(result.ordinaryX,result.expected.x+1)
  assert.deepEqual(errors,[])
  console.log('PASS 99-stage game, 600 steps, tick 137 mismatch, checkpoint 136, graphics recovery, cancel, restart and ordinary Play')
}finally{await closeResources(browser,server)}
} finally { temporary.dispose() }
