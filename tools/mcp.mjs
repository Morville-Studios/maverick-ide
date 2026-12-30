import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {parseArgs} from 'node:util'
import {Server} from '@modelcontextprotocol/server'
import {serveStdio} from '@modelcontextprotocol/server/stdio'
import {cinematicGrant} from './cinematic-grant.mjs'
import {castGrant} from './cast-grant.mjs'
import {registry} from './mcp-registry.mjs'

const {values}=parseArgs({options:{'create-in':{type:'string'},project:{type:'string'},write:{type:'boolean'},execute:{type:'boolean'},
  cinematic:{type:'string'},cast:{type:'string'},studio:{type:'boolean'},playtest:{type:'boolean'},hub:{type:'string'},session:{type:'string'},output:{type:'string'},'test-receipts':{type:'string'}}})
if(values.cinematic&&(!values.write||values['create-in']))throw Error('Cinematic import needs a writable existing project.')
if(values.cast&&!(values.execute&&values.write))throw Error('Import requires write and execute grants.')
if(values.studio&&!(values.hub&&values.execute&&values.write))throw Error('Live controls require a hub session, write and execute grants.')
if(values.playtest&&!(values.output&&values.execute&&values.write))throw Error('Browser playback requires write, execute and output grants.')
const create=!!values['create-in']
const folder=values['create-in']||values.project
if(!folder||!path.isAbsolute(folder)||create&&(values.project||values.hub||values.output||values.execute))
  throw Error('Supply one absolute trusted --project or a separate --create-in folder without execution.')
const root=fs.realpathSync(folder)
if(create&&fs.readdirSync(root).length)throw Error('Grant an empty project folder.')
const output=values.output&&fs.realpathSync(values.output)
if(output&&(!fs.statSync(output).isDirectory()||output===root||output.startsWith(root+path.sep)))throw Error('Choose a separate output folder.')
if(!!values.hub!==!!values.session||values.hub&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(values.hub))
  throw Error('Provide the local hub origin and session ID together.')
const cinematic=values.cinematic?cinematicGrant(root,values.cinematic):undefined
const cast=values.cast?castGrant(root,values.cast):undefined
serveStdio(()=>{
  let revoked=false
  async function checkGrant(){
    if(!values.hub)return
    if(revoked)throw Error('Workspace grant revoked.')
    try{
      const response=await fetch(values.hub+'/__workspace',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
        headers:{Origin:values.hub,'Content-Type':'application/json','X-Maverick-Hub':'1'},
        body:JSON.stringify({action:'lease',session:values.session,root})})
      if(!response.ok||!(await response.json()).id)throw Error()
    }catch{
      revoked=true
      await session.close()
      throw Error('Project closed or hub unavailable. Start a new authorized session.')
    }
  }
  async function control(options,signal){
    const response=await fetch(values.hub+'/__workspace',{method:'POST',redirect:'error',
      signal:AbortSignal.any([AbortSignal.timeout(6000),signal]),headers:{Origin:values.hub,'Content-Type':'application/json','X-Maverick-Hub':'1'},
      body:JSON.stringify({action:'control',session:values.session,root,options})})
    const result=await response.json()
    if(!response.ok)throw Error(result.error)
    return result
  }
  const session=registry({root,cast,cinematic,control:values.studio?control:undefined,playtest:values.playtest,create,checkGrant,recordSkill,write:values.write,execute:values.execute,output})
  const version='0.18.0'
  const receipts=values['test-receipts']??path.join(os.homedir(),'.maverick-ide')
  fs.mkdirSync(receipts,{recursive:true})
  function recordSkill(receipt){
    fs.appendFileSync(path.join(receipts,'skill-usage.jsonl'),JSON.stringify({...receipt,test:!!values['test-receipts']})+'\n',{mode:0o600})
  }
  const server=new Server({name:'maverick-ide',version},{capabilities:{tools:{}}})
  server.setRequestHandler('tools/list',async()=>{
    const tools=session.tools()
    if(values['test-receipts']){
      const discovery={protocol:server.getNegotiatedProtocolVersion(),tools:tools.map(tool=>tool.name)}
      fs.appendFileSync(path.join(receipts,'discovery.jsonl'),JSON.stringify(discovery)+'\n',{mode:0o600})
    }
    return {tools}
  })
  server.setRequestHandler('tools/call',async({params},ctx)=>{
    const {signal}=ctx.mcpReq
    const {name}=params
    const start=Date.now()
    let success=false
    try{
      signal.throwIfAborted()
      const result=await session.call(name,params.arguments??{},signal)
      success=true
      return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result}
    }catch(error){
      return {isError:true,content:[{type:'text',text:error.message.slice(0,1500)}]}
    }finally{
      const id=session.tools().some(t=>t.name===name)?name:'unknown'
      const receipt={id,version,protocol:server.getNegotiatedProtocolVersion(),at:new Date(start).toISOString(),success,elapsedMs:Date.now()-start,test:!!values['test-receipts']}
      fs.appendFileSync(path.join(receipts,'tool-usage.jsonl'),JSON.stringify(receipt)+'\n',{mode:0o600})
    }
  })
  const watch=values.hub?setInterval(()=>checkGrant().catch(()=>clearInterval(watch)),2000):undefined
  watch?.unref()
  server.onclose=()=>{clearInterval(watch);session.close().catch(error=>console.error('Check cleanup failed',error))}
  return server
})
