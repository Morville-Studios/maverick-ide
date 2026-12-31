// Opt-in, private Cat Fighters consumer. Copy only the managed project inputs.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {temporaryScope} from './temporary.mjs'
import {npm} from './journey-runtime.mjs'
import {inventory} from '../delivery.mjs'

const source=fs.realpathSync(process.argv[2])
const read=file=>JSON.parse(fs.readFileSync(file))
assert.equal(read(path.join(source,'maverick.project.json')).projectId,'catfighters')
const target={win32:'windows',linux:'linux',darwin:'macos'}[process.platform]
assert.ok(target)
const temporary=temporaryScope()
fs.mkdirSync('.artifacts',{recursive:true})
const base=temporary.directory(path.resolve('.artifacts/desktop-consumer-'))
const root=path.join(base,'copy'), output=path.join(base,'build')
const client=new Client({name:'desktop-consumer',version:'0.19.0'},{versionNegotiation:{mode:'auto'}})
try{
  fs.mkdirSync(root)
  fs.mkdirSync(output)
  for(const entry of ['.maverick-room/models','public','src','tools','tests','qa/contacts-sides.json','deliveries/v2/build',
    ...['deliveries/lagoon-v3/build','deliveries/lunyx-v3/build'].filter(dir=>fs.existsSync(path.join(source,dir,'manifest.json'))),
    'maverick.project.json','index.html',
    'package.json','package-lock.json','tsconfig.json','vite.config.cjs']){
    fs.cpSync(path.join(source,entry),path.join(root,entry),{recursive:true,filter:file=>{
      assert.ok(!fs.lstatSync(file).isSymbolicLink(),'Unexpected linked input')
      return true
    }})
  }
  const pin=read(path.join(root,'package.json')).dependencies['@morvillestudios/maverick']
  npm(['ci','--ignore-scripts','--no-audit','--no-fund'],root)
  npm(['test'],root)
  assert.notEqual(process.env.MAVERICK_QA_PORTABLE,'1')
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    'tools/mcp.mjs','--project',root,'--write','--execute','--output',output,'--playtest'
  ]}))
  const call=async(name,args={})=>{
    const result=await client.callTool({name:'maverick_ide.'+name,arguments:args},{timeout:300000})
    assert.ok(!result.isError,result.content[0].text.slice(0,500))
    return result.structuredContent
  }
  const {projectId,revision,engine}=await call('capabilities')
  assert.equal(engine,pin)
  const scope={projectId,revision}
  const scene=path.join(root,'src/content/scenes/training.scene.json')
  const original=fs.readFileSync(scene)
  const x=()=>read(scene).elements.find(e=>e.name==='left').pos.x
  const start=x()
  await call('inspect_project',{...scope,scene:'training'})
  const preview=await call('propose_scene',{...scope,scene:'training',names:['left'],dx:1,dy:0})
  const approval={...scope,approved:true,correlationId:'desktop'}
  const change=await call('apply_bundle',{...approval,token:preview.token,idempotencyKey:'move'})
  assert.equal(x(),start+1)
  await call('apply_bundle',{...approval,token:change.undo.token,idempotencyKey:'restore'})
  assert.deepEqual(fs.readFileSync(scene),original)
  await call('run_check',{...scope,kind:'check',idempotencyKey:'check',correlationId:'desktop'})
  console.log('PASS managed consumer check, edit, exact inverse',revision,engine)
  const shot=await call('playtest',{...approval,keys:[],idempotencyKey:'play'})
  assert.deepEqual(shot.diagnostics,{exceptions:0,missing:0,blocked:0,keys:[]})
  console.log('PASS independent web playtest',shot.buildId)
  const result=await call('package_game',{...approval,target:target+'-bundled',idempotencyKey:'package'})
  const folder=path.join(output,result.name)
  const receipt=read(path.join(folder,'delivery.json'))
  assert.equal(receipt.runtime.name,'electron')
  assert.equal(receipt.engine,pin)
  assert.equal(receipt.webZipSha256,shot.buildId,'Packaged bytes differ from the successful playtest')
  assert.equal(receipt.runtime.verifiedWebFiles,receipt.web.length)
  assert.deepEqual(inventory(folder,target==='macos').filter(f=>f.path!=='delivery.json'),receipt.files)
  console.log('PASS bundled consumer',receipt.ide,receipt.buildId,receipt.runtime)
  if(target==='windows'){
    const script=path.join(folder,'install.ps1')
    const install=()=>execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',script,
      '-Destination',base],{windowsHide:true,encoding:'utf8',timeout:180000,stdio:'pipe'}).trim()
    const executable=install()
    const installed=path.dirname(executable)
    assert.equal(path.dirname(installed),base)
    assert.ok(fs.statSync(executable).isFile())
    const before=inventory(installed)
    assert.deepEqual(before,receipt.files.filter(f=>f.path.startsWith('content/')).map(f=>({...f,path:f.path.slice(8)})))
    assert.throws(install,/prior installations/)
    fs.appendFileSync(path.join(folder,'content/THIRD-PARTY.txt'),'corrupt')
    fs.writeFileSync(path.join(folder,'delivery.json'),JSON.stringify({...receipt,buildId:'a'.repeat(64)}))
    assert.throws(install,/checksum mismatch/)
    assert.deepEqual(inventory(installed),before)
    assert.deepEqual(fs.readdirSync(base).sort(),['build',path.basename(installed),'copy'].sort())
    console.log('PASS independent install, refused overwrite, damaged update left prior package intact')
  }
}finally{
  try{await client.close()}finally{temporary.dispose()}
}
