// Private consumer check. Run locally from the IDE with a trusted Cat Fighters root.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {temporaryScope} from './temporary.mjs'
import {copyCatGame} from './cat-cast-fixture.mjs'
import {preview} from 'vite'
import {setTimeout as wait} from 'node:timers/promises'
import {editorBrowser} from './editor-browser.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {playerSession} from '../player-session.mjs'
import {tracePad} from '../playtest.mjs'

const consumer=path.resolve(process.argv[2])
const temporary=temporaryScope()
fs.mkdirSync('.artifacts',{recursive:true})
const base=temporary.directory(path.resolve('.artifacts/cat-pad-'))
const root=path.join(base,'game'),output=path.join(base,'captures')
const client=new Client({name:'pad-qa',version:'0.19.0'})
try{
  copyCatGame(consumer,root)
  fs.mkdirSync(output)
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:['tools/mcp.mjs','--project',root,'--test-receipts',base,'--write','--execute','--playtest','--output',output]}))
  const {tools}=await client.listTools()
  const schema=tools.find(tool=>tool.name==='maverick_ide.playtest').inputSchema
  const call=async(id,args={},reject=false)=>{
    const result=await client.callTool({name:'maverick_ide.'+id,arguments:args},{timeout:120000})
    assert.equal(!!result.isError,reject,result.content[0].text.slice(0,400))
    if(reject)console.log('Rejected',result.content[0].text.slice(0,120))
    return result.structuredContent
  }
  const {projectId,revision,engine}=await call('capabilities')
  console.log('CF-IDE-05',engine,Object.keys(schema.properties))
  const input={projectId,revision,approved:true,keys:[],correlationId:'pad-qa',idempotencyKey:'pad-run'}
  assert.ok(schema.properties.pad)
  const sample=(buttons=[],frames=3)=>({buttons,frames})
  const tap=b=>[sample([b]),sample()]
  const pad=[sample(),...tap(13),...tap(13),...tap(0),...tap(0),...tap(0),
    ...tap(11),sample([15]),sample([15,2]),sample([15]),sample([15,10],8),sample(),
    ...tap(1),...tap(10),{...sample(),connected:false}]
  await call('playtest',{...input,idempotencyKey:'bad-pad',pad:[sample([17])]},true)
  const shot=await call('playtest',{...input,pad})
  const {reads}=shot.diagnostics.pad
  console.log(shot.diagnostics,shot.sha256)
  assert.ok(reads>0)
  assert.deepEqual(shot.diagnostics,{exceptions:0,missing:0,blocked:0,keys:[],
    pad:{source:'synthetic-standard',frames:pad.reduce((n,s)=>n+s.frames,0),steps:pad.length,reads}})
  assert.equal(fs.readFileSync(path.join(output,shot.file)).length,shot.bytes)
  await inspectPractice(root,pad)
}finally{
  try{await client.close()}finally{temporary.dispose()}
}

// Reuse the MCP production build, without QA globals or writes to game code.
// Check consumer-specific UI here so it never enters the generic runner.
async function inspectPractice(root,pad){
  const server=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await browserSession(editorBrowser)
    const {send,evaluate,errors}=playerSession(browser)
    await send('Runtime.enable')
    await send('Emulation.setFocusEmulationEnabled',{enabled:true})
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.httpServer.address().port+'/'})
    for(let i=0;!await evaluate("!!document.querySelector('.home')");i++){
      if(i===200||errors.length)throw Error('Cat Fighters title did not load.')
      await wait(100)
    }
    const result=await evaluate(`(async()=>{
      const ticks=[]
      let busy=false,held=[]
      const check=()=>{
        const text=document.querySelector('.inputs')?.textContent
        if(!text||!document.querySelector('.training [data-id=freeze]')?.textContent.includes('Run'))return
        const tick=Number(text.match(/^#(\\d+)/)?.[1])
        if(tick!==ticks.at(-1))ticks.push(tick)
        if(navigator.getGamepads()[0]?.buttons[10].pressed)held.push(tick)
        busy ||= text.includes('Busy')
      }
      const observe=()=>{check();requestAnimationFrame(observe)}
      requestAnimationFrame(observe)
      await (${tracePad.toString()})(${JSON.stringify(pad)})
      return {ticks,held,busy,paused:!!document.querySelector('#resume')}
    })()`)
    console.log(result)
    const [start]=result.ticks
    assert.deepEqual(result.ticks,[start,start+1,start+2])
    assert.deepEqual(result.held,[...Array(8).fill(start+1),...Array(3).fill(start+2)])
    assert.ok(result.busy&&result.paused)
    assert.deepEqual(errors,[])
  }finally{await closeResources(browser,server)}
}
