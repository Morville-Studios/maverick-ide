import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import http from 'node:http'
import {editorBrowser} from './editor-browser.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {playerSession} from './player-session.mjs'

// Do not share a browser between cases: each case must prove process exit.
for(const mode of ['success','assertion','abort','timeout']){
  const server=http.createServer((_,response)=>response.end('disposable'))
  const controller=new AbortController()
  let session
  const run=async()=>{
    try{
      server.listen(0,'127.0.0.1')
      await once(server,'listening',{signal:AbortSignal.timeout(5000)})
      session=await browserSession(editorBrowser,false,{signal:controller.signal})
      const {send}=playerSession(session)
      await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'})
      if(mode==='assertion')assert.fail('intentional failure')
      if(mode==='abort')controller.abort()
      if(mode==='timeout'){
        const deadline=AbortSignal.timeout(25)
        await once(deadline,'abort')
        deadline.throwIfAborted()
      }
    }finally{await closeResources(session,server)}
  }
  if(mode==='assertion')await assert.rejects(run,/intentional failure/)
  else if(mode==='timeout')await assert.rejects(run,{name:'TimeoutError'})
  else await run()
  assert.equal(server.listening,false)
  assert.equal(fs.existsSync(session.profile),false)
  assert.throws(()=>process.kill(session.pid,0),{code:'ESRCH'})
  assert.equal(session.socket.readyState,WebSocket.CLOSED)
  await session.close()
  console.log('PASS browser, profile, socket and server cleanup on',mode)
}
await assert.rejects(browserSession(editorBrowser,false,{timeoutMs:1}),{name:'TimeoutError'})
console.log('PASS cancellation during browser startup')
