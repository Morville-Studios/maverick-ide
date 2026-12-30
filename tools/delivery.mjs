import {bundleWindows} from './desktop-electron/build.mjs'
import {creation} from './creation.cjs'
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
  if(!fs.lstatSync(root).isDirectory())throw Error('Expected a local delivery directory.')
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
// A matching digest at a different path does not authorize a second model use.
export function reviewExport(review,web){
  const indexedAssets=review.available.map(({key,expected})=>{
    const record=review.state.assets.find(a=>a.key===key)
    const hash=expected??(record&&!record.status?record.sha256:null)
    const scope=review.review.distributionPending.includes(key)?(record?.approval?'local':'pending'):'distribution'
    return {key,scope,matches:web.filter(f=>f.sha256===hash).map(f=>f.path)}
  })
  const modelPaths=new Map()
  for(const {key,expected} of review.available){
    if(expected&&key==='model:'+expected)modelPaths.set('models/'+expected+'.glb',expected)
  }
  const untrackedModels=[]
  for(const file of web){
    if(!/\.glb$/i.test(file.path))continue
    const expected=modelPaths.get(file.path)
    if(!expected)untrackedModels.push(file.path)
    else if(expected!==file.sha256)throw Error('Exported Room model differs from its saved digest: '+file.path)
    else modelPaths.delete(file.path)
  }
  const missingModels=[...modelPaths.keys()]
  const summary={creative:review.review.creative,pendingRights:review.review.distributionPending.length,
    untrackedModels:untrackedModels.length,missingModels:missingModels.length}
  return {indexedAssets,untrackedModels,missingModels,summary}
}
export function deliver(root,input,output){
  const {projectId,revision,target}=input
  if(input.approved!==true||!['web','windows','linux','mobile'].includes(target))throw Error('Choose a supported release target and approve the local build.')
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
  const requested=game.maverick?.desktopRuntime
  const bundled=target==='windows'&&requested==='bundled'
  if(requested&&['windows','linux'].includes(target)&&(!bundled||steam))
    throw Error('This project requires a supported bundled runtime. No browser or Steam fallback.')
  const cli=manifest.bin?.['maverick-deliver']
  if(target!=='web'&&!bundled&&(!cli||!inside(dir,fs.realpathSync(path.resolve(dir,cli)))))throw Error('No local delivery CLI. Review the engine migration.')
  const review=creation(root,{mode:'ask'})
  const snapshot=new Map()
  const {bytes:archive}=checkedWebBuild(root,project,revision,snapshot)
  const dist=path.join(root,'dist')
  const web=inventory(dist)
  if(snapshot.size!==web.length||web.some(f=>!snapshot.has(f.path)||sha256(snapshot.get(f.path))!==f.sha256))
    throw Error('Build changed after archive validation. Review and retry.')
  if(!bundled)snapshot.clear()
  if(creation(root,{mode:'ask'}).version!==review.version)throw Error('Project changed during export. Review and retry.')
  const {indexedAssets,untrackedModels,missingModels,summary}=reviewExport(review,web)
  const buildId=sha256(JSON.stringify(web))
  const name=projectId+'-'+target+'-'+buildId.slice(0,12)+(steam?'-steam-'+steam.depot:'')
  const destination=path.join(output,name)
  const put=(file,bytes)=>fs.writeFileSync(path.join(destination,file),bytes,{flag:'wx'})
  let runtime
  if(target==='web'){
    fs.mkdirSync(destination)
    put(projectId+'.zip',archive)
  }else if(bundled){
    runtime=bundleWindows({projectId,version:game.version,title:game.maverick.title??projectId,author:game.maverick.publisher??game.author,snapshot,web,destination})
    snapshot.clear()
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
  if(desktop)put('content/THIRD-PARTY.txt',notices.join('\n\n'))
  if(steam){
    const script=fs.readFileSync(path.join(destination,'preview.vdf'),'utf8')
    if(!/"Preview"\s+"1"/i.test(script)||!script.includes(steam.depot)||!script.includes(steam.app))
      throw Error('Unverified Steam preview. Discard this output.')
    const mapping='      "FileMapping"\n      {\n        "LocalPath" "'+path.basename(executable)+'"\n        "DepotPath" "."\n      }'
    const preview=script.replaceAll('\r\n','\n')
    if(!preview.includes(mapping)||preview.match(/"FileMapping"/gi)?.length!==1||/"SetLive"/i.test(preview))
      throw Error('Unexpected Steam depot layout. Review the generated preview.')
    const noticesMapping=mapping.replace('"'+path.basename(executable)+'"','"THIRD-PARTY.txt"')
    fs.writeFileSync(path.join(destination,'preview.vdf'),preview.replace(mapping,mapping+'\n'+noticesMapping))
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
    buildId,web,reviewedContent:review.project.content,indexedAssets,untrackedModels,missingModels,files:inventory(destination),steam,
    executable,...(bundled?{runtime}:{}),updates:bundled?'Manual replacement. Keep the project ID and game data directory stable.':'Manual replacement. Retain the prior build, project ID, browser profile and storage origin.',
    distribution:'Local verification only. Inspect all assets, permissions and licenses before distribution.',
    requirements:bundled?['Windows x64','WebGL2 graphics']:desktop?['x64','installed compatible browser','loopback networking']:['compatible browser'],
    verification:{...summary,nativeProbe:!bundled&&desktop&&process.arch==='x64'&&(process.platform==='win32'?'windows':process.platform)===target,
      installation:'pending',assetRights:'owner review required',storeApproval:'not submitted'}}
  put('delivery.json',JSON.stringify(receipt,null,2)+'\n')
  return {name,target,buildId,files:receipt.files.length,summary:receipt.verification,requirements:receipt.requirements}
}
