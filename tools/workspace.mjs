import {roomControl} from './room-control.mjs'
import {analyzeGame} from './game-analysis.mjs'
import {deliver} from './delivery.mjs'
import {planMigration} from './migration.mjs'
import {snapshot,copyProject,moveProject} from './project-lifecycle.mjs'
import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID,createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {renderWizardProject} from './editor/project-wizard-files.mjs'

const ide=fileURLToPath(new URL('../',import.meta.url))
const engine='@morvillestudios/maverick'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const target=read(path.join(ide,'package.json')).dependencies[engine]
const same=(a,b)=>path.relative(a,b)===''
const contains=(a,b)=>{
  const rel=path.relative(a,b)
  return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function canonical(input){
  if(typeof input!=='string'||!path.isAbsolute(input)||!path.parse(input).root||
    (process.platform==='win32'&&!/^[a-z]:[\\/]/i.test(input)))throw Error('Enter an absolute local folder path.')
  const root=fs.realpathSync(input)
  if(!fs.statSync(root).isDirectory()||contains(root,ide)||same(root,os.homedir())||
    root.split(path.sep).some(part=>['node_modules','.git'].includes(part.toLowerCase())))
    throw Error('Select a dedicated game folder outside installation and system roots.')
  return root
}
function localFile(root,relative){
  const file=path.join(root,relative)
  if(!same(file,fs.realpathSync(file))||!fs.statSync(file).isFile())throw Error('Expected a local project file at '+relative)
  return file
}
export function inspect(input){
  const root=canonical(input)
  for(const flag of ['.maverick-copy-in-progress','.maverick-init-in-progress.json']){
    if(fs.existsSync(path.join(root,flag)))throw Error('Incomplete project copy or creation.')
  }
  const index=read(localFile(root,'maverick.project.json'))
  if(!Number.isInteger(index.schemaVersion)||index.schemaVersion<1||index.schemaVersion>6||
     typeof index.projectId!=='string'||!index.projectId.trim())throw Error('Unsupported project schema or missing ID.')
  localFile(root,'tools/project.cjs')
  const pkg=read(localFile(root,'package.json'))
  const pin=pkg.devDependencies?.[engine]??pkg.dependencies?.[engine]
  if(typeof pin!=='string'||!/^\d+\.\d+\.\d+(-[\w.-]+)?$/.test(pin))throw Error('An exact Maverick dependency pin is required.')
  const lock=path.join(root,'package-lock.json')
  const locked=fs.existsSync(lock)?read(localFile(root,'package-lock.json')).packages?.['node_modules/'+engine]?.version:null
  const installedFile='node_modules/'+engine+'/package.json'
  const installed=fs.existsSync(path.join(root,installedFile))?read(localFile(root,installedFile)).version:null
  const status=locked&&locked!==pin?'Lockfile mismatch':!installed?'Install required':installed!==pin?'Installed version mismatch':pin!==target?'Different IDE engine':'Ready'
  const revision=createHash('sha256')
  for(const file of ['maverick.project.json','package.json','package-lock.json','tools/project.cjs',installedFile]){
    if(fs.existsSync(path.join(root,file)))revision.update(fs.readFileSync(localFile(root,file)))
  }
  return {root,id:index.projectId,schema:index.schemaVersion,pin,installed,locked,target,status,
    ready:installed===pin&&(!locked||locked===pin),revision:revision.digest('hex')}
}
export function previewGame(options){
  const template=read(path.join(ide,'tools/editor/new-project-template.json'))
  return renderWizardProject(template,options)
}
export function wizardReceipt(rendered){
  const files=rendered.files.map(({path:file,bytes})=>({
    file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')
  }))
  const sha256=createHash('sha256').update(JSON.stringify([rendered.directories,files])).digest('hex')
  return {files,sha256}
}
export function createGame(input,options,expectedDigest){
  const root=canonical(input)
  if(fs.readdirSync(root).length)throw Error('Select an empty folder.')
  const rendered=previewGame(options)
  if(expectedDigest!==undefined && wizardReceipt(rendered).sha256!==expectedDigest)
    throw Error('Generated files changed. Preview the wizard options again.')
  const marker=path.join(root,'.maverick-init-in-progress.json')
  fs.writeFileSync(marker,JSON.stringify({projectId:rendered.projectId,files:rendered.files.map(f=>f.path)}),{flag:'wx'})
  const make=relative=>{
    let dir=root
    for(const part of relative.split('/')){
      if(!part||part==='.')continue
      if(part==='..'||/[\\:]/.test(part))throw Error('Invalid directory')
      dir=path.join(dir,part)
      if(!fs.existsSync(dir))fs.mkdirSync(dir)
      if(!same(dir,fs.realpathSync(dir)))throw Error('Unexpected directory link.')
    }
    return dir
  }
  for(const dir of rendered.directories)make(dir)
  for(const file of rendered.files){
    const dir=make(path.posix.dirname(file.path))
    fs.writeFileSync(path.join(dir,path.posix.basename(file.path)),file.bytes,{flag:'wx'})
  }
  fs.unlinkSync(marker)
  return inspect(root)
}

export function workspace({openGame,settings=path.join(os.homedir(),'.maverick-ide','recent.json')}){
  let active=null,busy=false,grant=null
  const openTabs=()=>{
    const names=[]
    for(const [id,{page,time}] of active.tabs){
      if(Date.now()-time>120000)active.tabs.delete(id)
      else names.push(page)
    }
    return names.sort()
  }
  const recent=()=>{
    if(!fs.existsSync(settings))return []
    const items=read(settings)
    if(!Array.isArray(items)||items.some(r=>typeof r?.root!=='string'||typeof r.id!=='string'))throw Error('Invalid recents file. Preserve it for recovery.')
    return items.slice(0,10)
  }
  function save(items){
    fs.mkdirSync(path.dirname(settings),{recursive:true})
    const tmp=settings+'.'+randomUUID()
    fs.writeFileSync(tmp,JSON.stringify(items.slice(0,10),null,2),{flag:'wx',mode:0o600})
    fs.renameSync(tmp,settings)
  }
  function remember({root,id,pin},previous){
    save([{root,id,pin},...recent().filter(r=>!same(r.root,root)&&r.root!==previous)])
  }
  async function close(){
    active?.control.close()
    if(active)await active.server.close()
    active=null
  }
  async function run({action,root,previous,options,revision,trust,session,ticket,destination,name,confirmation,target,steam,publisher},signal){
    if(busy)throw Error('A workspace operation is in progress.')
    busy=true
    try{
      if(action==='lease'||action==='control'||action==='analysis'){
        if(!active||active.info.session!==session||!same(active.info.root,root))throw Error('Workspace grant revoked.')
        if(action==='analysis'){
          const project=inspect(root)
          if(trust!==true||!project.ready||project.revision!==active.info.revision)
            throw Error('Review the analysis input and reopen the project if its configuration changed.')
          return await analyzeGame(root,options,signal)
        }
        if(action==='control')return active.control.request(options,signal)
        return {id:active.info.id}
      }
      if(action==='list')return {active:active?{...active.info,tabs:openTabs()}:undefined,items:recent().map(item=>{
        try{
          const p=inspect(item.root)
          if(!same(item.root,p.root)||p.id!==item.id)return {...item,status:'Folder identity changed'}
          return {...p,status:p.pin!==item.pin?'Engine pin changed':p.status}
        }catch{return {...item,status:'Missing, moved or incompatible'}}
      })}
      if(action==='forget'){
        save(recent().filter(r=>r.root!==root))
        return {}
      }
      if(action==='close'){
        if(!active||session!==active.info.session)throw Error('Stale workspace session.')
        const tabs=openTabs()
        if(tabs.length&&confirmation!==JSON.stringify(tabs))throw Error('Open Studio tabs changed. Refresh and review before closing.')
        await close()
        return {}
      }
      if(action==='create'){
        const p=createGame(root,options)
        remember(p)
        return p
      }
      const project=inspect(root)
      if(action==='inspect')return project
      if(project.revision!==revision||project.root!==root)throw Error('Project changed. Inspect the folder again.')
      if(action==='relink'){
        const item=recent().find(r=>r.root===previous)
        if(!item||item.id!==project.id)throw Error('Select the same project ID to relink.')
        remember(project,previous)
        return project
      }
      if(action==='review'){
        if(active)throw Error('Save changes and close the active project before managing files.')
        const source=snapshot(root)
        grant={root,revision:source.revision,ticket:randomUUID()}
        const {changes,...migration}=planMigration(project,source)
        return {ticket:grant.ticket,count:source.files.length,bytes:source.bytes,migration:{...migration,files:[...changes.keys()]}}
      }
      if(action==='deliver'){
        if(!project.ready||active||!grant||grant.ticket!==ticket||grant.root!==root||trust!==true||
          snapshot(root).revision!==grant.revision)throw Error('Close the project, review changes and approve the build first.')
        grant=null
        const tools=createRequire(import.meta.url)(path.join(root,'tools/project.cjs'))
        return deliver(root,{projectId:project.id,revision:tools.revision(root),target,steam,publisher,approved:true},destination)
      }
      if(['migrate','saveAs','backup','restore','rename','trash'].includes(action)){
        const checked=grant
        grant=null
        if(active||!checked||checked.root!==root||checked.ticket!==ticket)
          throw Error('Review the closed project first.')
        const source=snapshot(root)
        if(source.revision!==checked.revision)throw Error('Project changed since review.')
        if(action==='rename'||action==='trash'){
          if(contains(root,settings)||contains(root,process.cwd())||
            (contains(ide,root)&&!contains(path.join(ide,'.artifacts'),root)))
            throw Error('Cannot move IDE, settings or working directories.')
          const to=moveProject(root,action,name,confirmation)
          if(action==='trash')save(recent().filter(r=>!same(r.root,root)))
          else remember(inspect(to),root)
          return {root:to}
        }
        const to=canonical(destination)
        if(contains(root,to)||contains(to,root))throw Error('Select a separate destination.')
        if(action==='saveAs'&&!name)throw Error('A new project ID is required.')
        let changes
        if(action==='migrate'){
          const plan=planMigration(project,source)
          if(plan.reason||confirmation!=='MIGRATE '+project.id+' '+plan.to)
            throw Error(plan.reason??'Explicit migration approval required.')
          changes=plan.changes
        }
        copyProject(project,to,source,action==='saveAs'?name:undefined,changes)
        const result=inspect(to)
        if(action!=='backup')remember(result)
        return result
      }
      if(action!=='open'||trust!==true)throw Error('Explicitly trust this project before opening.')
      if(active)throw Error('Save your work and close the current project first.')
      if(!project.ready)throw Error(project.status+'. Check the pinned dependencies in the game folder.')
      const tabs=new Map()
      const control=roomControl(root)
      const server=await openGame(root,{tabs,control})
      const info={...project,session:randomUUID(),url:'http://127.0.0.1:'+server.httpServer.address().port+'/tools/editor/index.html'}
      active={server,info,tabs,control}
      try{remember(project)}catch(error){await close();throw error}
      return info
    }finally{busy=false}
  }
  return {run,close}
}
