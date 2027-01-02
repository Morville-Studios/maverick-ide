// Local-only CF-IDE-06. Measure the consumer's own composed pose, never a Room approximation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {temporaryScope} from './temporary.mjs'
import {copyCatGame} from './cat-cast-fixture.mjs'

const temporary=temporaryScope()
fs.mkdirSync('.artifacts',{recursive:true})
const base=temporary.directory(path.resolve('.artifacts/cat-clearance-'))
const root=path.join(base,'game')
const client=new Client({name:'clearance-qa',version:'0.19.0'})
try{
  copyCatGame(path.resolve(process.argv[2]),root)
  await client.connect(new StdioClientTransport({command:process.execPath,
    args:['tools/mcp.mjs','--project',root,'--test-receipts',base,'--execute','--write']}))
  const call=async(name,args={},reject=false)=>{
    const result=await client.callTool({name:'maverick_ide.'+name,arguments:args})
    assert.equal(!!result.isError,reject,result.content[0].text.slice(0,220))
    return result.structuredContent
  }
  const {projectId,revision}=await call('capabilities')
  const scope={projectId,revision}
  const {roomRevision,actors}=await call('inspect_room',scope)
  const supported=(await client.listTools()).tools.find(t=>t.name.endsWith('.inspect_room')).inputSchema.properties.sample
  console.log('inspect_room sample input',!!supported,'Room',roomRevision)
  const run=(...args)=>execFileSync(process.execPath,args,{cwd:root,stdio:'inherit',windowsHide:true,timeout:180000})
  run(process.env.npm_execpath,'run','build:qa')
  run('tools/qa.js','gameplay','pose')
  const read=file=>JSON.parse(fs.readFileSync(path.join(root,file)))
  const poses=read('.artifacts/gameplay.json')
  const member='edf946b6-df26-47c1-ae77-a236285f804a'
  const tier=read('src/game/tiers.json')[member].gameplay
  const actor=member+'-1'
  assert.equal(actors.find(a=>a.id===actor).asset,'glb-'+tier)
  for(const [tick,expected] of [[15,-8.51],[213,-7.51]]){
    const minY=poses.find(row=>row.t===tick).p0.min
    console.log('consumer',tick,minY*1000,'mm')
    if(!supported)continue
    const sample={roomRevision,actor,tier,tick,mesh:'sole or footwear (minimum across matches)',space:'world-y-up-metres',floor:0,minY}
    const {clearance}=await call('inspect_room',{...scope,sample})
    assert.equal(clearance.source,'consumer')
    assert.ok(Math.abs(clearance.mm-expected)<=1)
    assert.equal((await call('inspect_room',{...scope,sample:{...sample,floor:minY}})).clearance.mm,0)
    for(const bad of [{roomRevision:'0'.repeat(64)},{tier:'0'.repeat(64)},{actor:'unknown'},{space:'local'}])
      await call('inspect_room',{...scope,sample:{...sample,...bad}},true)
  }
  assert.ok(supported,'Missing consumer sample input')
  assert.equal((await call('inspect_room',scope)).roomRevision,roomRevision)
  console.log('PASS CF-IDE-06')
}finally{
  try{await client.close()}finally{temporary.dispose()}
}
