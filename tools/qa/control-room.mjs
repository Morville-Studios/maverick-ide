import {browserSession} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {playerSession} from './player-session.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'

export async function controlRoom(client,url){
  const browser=await browserSession(editorBrowser)
  const {send,evaluate,errors}=playerSession(browser)
  const call=async(name,args={},fail=false)=>{
    const result=await client.callTool({name:'maverick_ide.'+name,arguments:args})
    assert.equal(!!result.isError,fail,result.content[0].text.slice(0,300))
    return result.structuredContent
  }
  try{
    const {projectId,revision}=await call('capabilities')
    const {roomRevision}=await call('inspect_room',{projectId,revision})
    const drive=(command,key,fail=false,extra={})=>call('control_room',{projectId,revision,roomRevision,
      command,approved:true,correlationId:'qa-room',idempotencyKey:key,...extra},fail)
    await drive('step','no-consent',true)
    await send('Runtime.enable')
    await send('Page.navigate',{url:new URL('room-studio.html',url).href})
    for(let i=0;i<600;i++){
      if(await evaluate("document.querySelector('#status')?.textContent==='Room reopened'"))break
      await wait(100)
    }
    assert.equal(await evaluate("document.getElementById('share-room')?.hidden"),false,JSON.stringify(errors))
    const click=id=>evaluate("document.getElementById("+JSON.stringify(id)+").click()")
    await click('share-room')
    await wait(650)
    await drive('step','wrong-room',true,{roomRevision:'0'.repeat(64)})
    await drive('save','bad-command',true)
    assert.equal((await drive('inspect','initial')).tick,0)
    assert.equal((await drive('step','once')).tick,1)
    assert.equal((await drive('step','once')).tick,1)
    assert.equal((await drive('inspect','second')).tick,1)
    assert.equal((await drive('play','play')).running,true)
    await wait(500)
    const paused=await drive('pause','pause')
    assert.equal(paused.running,false)
    assert.ok(paused.tick>1)
    assert.equal((await drive('stop','reset')).tick,0)
    await click('box')
    await drive('step','dirty',true)
    await click('share-room')
    await drive('inspect','released',true)
    assert.deepEqual(errors,[])
    console.log('PASS shared Room Studio playback, consent, stale, duplicate, dirty and revoked controls')
  }finally{await browser.close()}
}
