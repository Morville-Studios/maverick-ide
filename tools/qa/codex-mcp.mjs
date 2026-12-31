import {stopChild} from '../browser-session.mjs'
import {withClientHome} from './mcp-home.mjs'
// Optional local protocol test. No prompt, model turn, login or user configuration.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

export async function verifyCodex(root,{write=false}={}){
  return withClientHome(root,'codex',(game,home)=>checkCodex(game,home,write))
}

async function checkCodex(game,home,write){
  const args=[fileURLToPath(new URL('../mcp.mjs',import.meta.url)),'--project',game,'--test-receipts',home]
  if(write)args.push('--write')
  fs.writeFileSync(path.join(home,'config.toml'),[
    '[analytics]','enabled = false','[mcp_servers.maverick_ide]',
    'command = '+JSON.stringify(process.execPath),'args = '+JSON.stringify(args),'startup_timeout_sec = 45'
  ].join('\n'))
  const env={CODEX_HOME:home,HOME:home,USERPROFILE:home,OPENAI_BASE_URL:'http://127.0.0.1:1/v1'}
  for(const key of ['SystemRoot','PATH','PATHEXT','TEMP','TMP','LOCALAPPDATA','APPDATA','ComSpec'])
    if(process.env[key])env[key]=process.env[key]
  // A Windows console host can retain its inherited working directory after
  // app-server exits. Keep config and receipts in the disposable home only.
  const cwd=fileURLToPath(new URL('.',import.meta.url))
  const child=spawn('codex',['app-server'],{cwd,env,windowsHide:true,detached:process.platform!=='win32',stdio:['pipe','pipe','ignore']})
  const stopped=new Promise(resolve=>child.once('close',resolve))
  const pending=new Map()
  let serial=0
  const send=message=>child.stdin.write(JSON.stringify(message)+'\n')
  const rpc=(method,params)=>new Promise((resolve,reject)=>{
    const id=++serial
    const timer=setTimeout(()=>{
      pending.delete(id)
      reject(Error(method+' timed out'))
    },65000)
    pending.set(id,msg=>{
      clearTimeout(timer)
      pending.delete(id)
      if(msg.error)reject(Error(method+' '+msg.error.message))
      else resolve(msg.result)
    })
    send({method,id,params})
  })
  function fail(error){
    for(const settle of pending.values())settle({error})
  }
  child.on('error',fail)
  child.on('exit',code=>fail(Error('Codex exited '+code)))
  child.stdin.on('error',fail)
  const lines=createInterface({input:child.stdout})
  lines.on('error',fail)
  lines.on('line',line=>{
    try{
      const msg=JSON.parse(line)
      if(msg.method&&msg.id!=null)send({id:msg.id,error:{code:-32601,message:'Unsupported test request'}})
      else pending.get(msg.id)?.(msg)
    }catch{fail(Error('Invalid Codex app-server response'))}
  })
  try{
    const init=await rpc('initialize',{clientInfo:{name:'maverick_qa',version:'0.19.0'},capabilities:{experimentalApi:true}})
    send({method:'initialized'})
    const server='maverick_ide'
    const {thread}=await rpc('thread/start',{cwd:home,ephemeral:true,sandbox:'read-only'})
    const threadId=thread.id
    const {data}=await rpc('mcpServerStatus/list',{serverName:server,threadId})
    const entry=data.find(item=>item.name===server)
    assert.ok(entry?.tools?.['maverick_ide.capabilities'],entry?.toolsError??'Missing IDE tools')
    assert.equal(!!entry.tools['maverick_ide.apply_bundle'],write)
    assert.ok(!entry.tools['maverick_ide.run_check'])
    const call=(tool,params)=>rpc('mcpServer/tool/call',{server,threadId,tool:'maverick_ide.'+tool,arguments:params})
    const result=await call('capabilities',{})
    const {projectId,revision,engine}=result.structuredContent
    assert.equal(engine,'1.3.1')
    const inspected=await call('inspect_project',{projectId,revision,scene:'starter'})
    assert.equal(inspected.structuredContent.projectId,projectId)
    assert.ok((await call('inspect_project',{projectId:'outside',revision})).isError)
    const receipts=fs.readFileSync(path.join(home,'tool-usage.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
    assert.ok(receipts.every(r=>r.test&&r.protocol))
    console.log('Codex protocol',receipts[0].protocol)
    console.log('PASS Codex discovery, grant checks and scope rejection',init.userAgent?.split(' ')[0],Object.keys(entry.tools).length)
    if(write){
      const file='src/game/HarborRules.mjs'
      const local=path.join(game,file)
      const before=fs.readFileSync(local,'utf8')
      assert.equal(before,'export const reward=1\n')
      const change=await call('propose_logic',{projectId,revision,file,search:'reward=1',replacement:'reward=2'})
      const preview=change.structuredContent
      assert.equal(preview.file,file)
      assert.equal(fs.readFileSync(local,'utf8'),before)
      const apply=async({token,revision},idempotencyKey)=>{
        const response=await call('apply_bundle',{projectId,revision,token,idempotencyKey,approved:true,correlationId:'codex-qa'})
        assert.ok(!response.isError,response.content[0].text.slice(0,200))
        return response.structuredContent
      }
      const applied=await apply(preview,'codex-edit')
      try{
        const reopened=await call('inspect_project',{projectId,revision:applied.revision,file})
        assert.equal(reopened.structuredContent.source,'export const reward=2\n')
        assert.equal(fs.readFileSync(local,'utf8'),reopened.structuredContent.source)
      }finally{await apply(applied.undo,'codex-undo')}
      assert.equal(fs.readFileSync(local,'utf8'),before)
      console.log('PASS Codex proposal, checked apply, reread and exact undo')
    }
  }finally{
    lines.close()
    child.stdin.end()
    await Promise.race([stopped,new Promise(resolve=>setTimeout(resolve,4000).unref())])
    await stopChild(child,true)
  }
}

if(process.argv[1]===fileURLToPath(import.meta.url))await verifyCodex(process.argv[2])
