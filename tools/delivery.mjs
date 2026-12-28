import {checkedWebBuild} from './editor/web-build.mjs'
import path from 'node:path'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {projectEngine} from './editor/engine-api.mjs'

const json=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const ide=fileURLToPath(new URL('../',import.meta.url))
const sha256=data=>createHash('sha256').update(data).digest('hex')
const inside=(base,file)=>{
  const p=path.relative(base,file)
  return !path.isAbsolute(p)&&p!=='..'&&!p.startsWith('..'+path.sep)
}
function inventory(root){
  const files=[]
  function walk(dir){
    for(const name of fs.readdirSync(dir).sort()){
      const file=path.join(dir,name),info=fs.lstatSync(file)
      if(info.isDirectory()){walk(file);continue}
      if(!info.isFile())throw Error('Unexpected link in delivery.')
      files.push({path:path.relative(root,file).replaceAll('\\','/'),bytes:info.size,sha256:sha256(fs.readFileSync(file))})
    }
  }
  walk(root)
  return files
}
function ids(steam){
  for(const id of [steam.app,steam.depot,...(steam.packageId===undefined?[]:[steam.packageId])]){
    if(typeof id!=='string'||!(/^[1-9][0-9]{0,9}$/).test(id)||Number(id)>4294967295)throw Error('Use numeric Steam app and depot IDs.')
  }
  if(!/^[A-Za-z0-9_-]{1,48}$/.test(steam.branch??''))throw Error('Use a short review branch name.')
  return {app:steam.app,depot:steam.depot,branch:steam.branch,packageId:steam.packageId??null,previewOnly:true}
}
export function deliver(root,input,output){
  const {projectId,revision,target}=input
  if(!input.approved||!['web','windows','linux','mobile'].includes(target))throw Error('Choose a supported release target and approve the local build.')
  if(!path.isAbsolute(output)||path.relative(output,fs.realpathSync(output))||inside(root,output)||
     inside(output,root)||!fs.statSync(output).isDirectory())throw Error('Select a separate existing output directory.')
  if(!/^[a-z][a-z0-9_-]{0,47}$/.test(projectId))throw Error('Use a portable game ID.')
  const game=json(path.join(root,'package.json'))
  if(target!=='web'&&!/vite build --base=(?:\.\/|\/)(?:\s|$)/.test(game.scripts?.build))throw Error('Desktop and mobile delivery need a root or relative hosting base.')
  const steam=input.steam?ids(input.steam):null
  if(steam&&!['windows','linux'].includes(target))throw Error('Steam preview requires a single desktop depot.')
  const project=createRequire(import.meta.url)(path.join(root,'tools/project.cjs'))
  if(json(path.join(root,'maverick.project.json')).projectId!==projectId||project.revision(root)!==revision)
    throw Error('Stale export revision.')
  const {dir,manifest}=projectEngine(root)
  const pin=game.devDependencies?.[manifest.name]??game.dependencies?.[manifest.name]
  if(pin!==manifest.version||!inside(root,dir))throw Error('Install the project’s exact engine pin before delivery.')
  const cli=manifest.bin?.['maverick-deliver']
  if(target!=='web'&&(!cli||!inside(dir,fs.realpathSync(path.resolve(dir,cli)))))throw Error('No local delivery CLI. Review the engine migration.')
  const {bytes:archive}=checkedWebBuild(root,project,revision)
  const dist=path.join(root,'dist')
  const web=inventory(dist)
  const buildId=sha256(JSON.stringify(web))
  const name=projectId+'-'+target+'-'+buildId.slice(0,12)+(steam?'-steam-'+steam.depot:'')
  const destination=path.join(output,name)
  const put=(file,bytes)=>fs.writeFileSync(path.join(destination,file),bytes,{flag:'wx'})
  if(target==='web'){
    fs.mkdirSync(destination)
    put(projectId+'.zip',archive)
  }else{
    execFileSync(process.execPath,[path.resolve(dir,cli),projectId,dist,destination,target,...(steam?[steam.app,steam.depot]:[])],
      {cwd:root,timeout:180000,windowsHide:true,stdio:['ignore','pipe','pipe']})
    if(sha256(JSON.stringify(inventory(dist)))!==buildId)throw Error('Build changed while packaging. Discard the output.')
  }
  const three=path.dirname(createRequire(path.join(dir,'package.json')).resolve('three'))
  const notices=[dir,path.dirname(three)].map(folder=>{
    const pkg=json(path.join(folder,'package.json'))
    return [pkg.name+' '+pkg.version,fs.readFileSync(path.join(folder,'LICENSE'),'utf8')].join('\n')
  })
  put('THIRD-PARTY.txt',notices.join('\n\n'))
  const desktop=['windows','linux'].includes(target)
  const executable=desktop?'content/'+projectId+(target==='windows'?'.exe':''):null
  if(steam){
    const script=fs.readFileSync(path.join(destination,'preview.vdf'),'utf8')
    if(!/"Preview"\s+"1"/i.test(script)||!script.includes(steam.depot)||!script.includes(steam.app))
      throw Error('Unverified Steam preview. Discard this output.')
    const checklist={
      format:1,projectId,target,buildId,version:game.version,...steam,
      launch:{executable:path.basename(executable),workingDirectory:'.',architecture:'x64'},
      packageMapping:steam.packageId?{packageId:steam.packageId,depots:[steam.depot]}:null,
      dependencies:['System browser with WebGL2','Loopback networking'],
      releaseReady:false,verifiedCapabilities:[],
      pending:['Check package and branch assignments','Verify browser availability on a clean host',
        'Confirm asset rights and third-party notices','Check startup and shutdown through Steam',
        'Test offline, fullscreen, controller input and user-visible errors','Compare store claims with this build',
        'Record installation, saves, updates and uninstall results','Obtain owner and partner review']
    }
    put('steam-review.json',JSON.stringify(checklist,null,2)+'\n')
  }
  const receipt={target,projectId,version:game.version,revision,engine:manifest.version,ide:json(path.join(ide,'package.json')).version,
    buildId,web,files:inventory(destination),steam,
    executable,updates:'Manual replacement. Retain the prior build, project ID, browser profile and storage origin.',
    distribution:'Local verification only. Inspect all assets, permissions and licenses before distribution.',
    requirements:desktop?['x64','installed compatible browser','loopback networking']:['compatible browser'],
    verification:{nativeProbe:desktop&&process.arch==='x64'&&(process.platform==='win32'?'windows':process.platform)===target,
      installation:'pending',assetRights:'owner review required',storeApproval:'not submitted'}}
  put('delivery.json',JSON.stringify(receipt,null,2)+'\n')
  return {name,target,buildId,files:receipt.files.length,summary:receipt.verification,requirements:receipt.requirements}
}
