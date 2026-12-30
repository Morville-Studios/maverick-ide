'use strict'
const path=require('node:path')
const fs=require('node:fs')
const {createHash}=require('node:crypto')
function readOptional(root,name){
  let current=root
  for(const component of name.split('/')){
    current=path.join(current,component)
    const stat=fs.lstatSync(current,{throwIfNoEntry:false})
    if(!stat)return null
    if(stat.isSymbolicLink())throw Error('Linked Room document.')
  }
  if(!fs.statSync(current).isFile()||fs.statSync(current).size>8*1024*1024)throw Error('Invalid Room document.')
  return JSON.parse(fs.readFileSync(current,'utf8'))
}
function assets(root){
  const index=JSON.parse(fs.readFileSync(path.join(root,'maverick.project.json')))
  const indexed=(index.resources??[]).filter(r=>typeof r.asset==='string').map(r=>({key:r.kind+':'+r.id,file:r.asset}))
  const room=readOptional(root,'public/room.json')
  const files=new Map()
  function track(type,digest,usage){
    if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('Invalid Room asset digest.')
    const key=type+':'+digest
    const file=type==='model'?'.maverick-room/models/'+digest+'.glb':'public/portrait-maps/'+digest+'.png'
    if(!files.has(key))files.set(key,{key,file,expected:digest,uses:[]})
    files.get(key).uses.push(usage)
  }
  const sceneDir=path.join(root,'public/cinematics')
  if(fs.existsSync(sceneDir)){
    if(path.relative(sceneDir,fs.realpathSync(sceneDir)))throw Error('Linked cinematic directory.')
    for(const id of fs.readdirSync(sceneDir)){
      if(!/^[a-z][a-z0-9-]*$/.test(id)||!fs.lstatSync(path.join(sceneDir,id)).isDirectory())continue
      const cue=readOptional(root,'public/cinematics/'+id+'/cue.json')
      if(!cue||cue.version!==1||cue.id!==id||!cue.manifest)continue
      for(const [role,name] of Object.entries(cue.files??{})){
        if(!['video.webm','video.mp4','captions.vtt','audio.wav'].includes(name))throw Error('Unknown cinematic asset.')
        const key='cinematic:'+id+':'+role
        files.set(key,{key,file:'public/cinematics/'+id+'/'+name,uses:[{actor:id,trigger:cue.trigger}],required:true})
      }
    }
  }
  if(!room)return indexed.concat([...files.values()])
  for(const asset of room.assets??[])track('model',asset.sha256,{actors:room.actors.filter(a=>a.asset===asset.id).map(a=>a.id).sort()})
  const streams=readOptional(root,'tools/room-streams.json')
  const portraits=readOptional(root,'tools/room-portraits.json')
  for(const actor of room.actors??[]){
    const stream=streams?.actors?.[actor.id]
    if(stream?.asset===actor.asset&&stream){
      for(const tier of stream.build.entries.filter(e=>e.id===stream.member))
        track('model',tier.sha256,{actor:actor.id,member:stream.member,revision:stream.revision,lod:tier.lod,rig:tier.rigProfile})
    }
    const look=portraits?.actors?.[actor.id]
    if(look?.asset===actor.asset&&look)for(const digest of look.maps??[])track('portrait',digest,{actor:actor.id})
  }
  return indexed.concat([...files.values()])
}
function fingerprint(root,key,available=assets(root)){
  const resource=available.find(r=>r.key===key)
  if(!resource||(!resource.expected&&!resource.required&&!resource.file.startsWith('src/content/'))||resource.file.split('/').some(p=>!p||p==='.'||p==='..'||/[\\:]/.test(p)))
    throw Error('Select an indexed local asset.')
  const file=path.join(root,resource.file)
  if(path.relative(file,fs.realpathSync(file))||!fs.statSync(file).isFile())throw Error('Asset must be inside the project.')
  const sha256=createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  if(resource.expected&&sha256!==resource.expected)throw Error('Room content does not match its saved digest. Restore or reimport the model or portrait.')
  return {...resource,format:path.extname(file).slice(1),sha256}
}
function records(root,state,input,receipt,text){
  const {operation}=input
  if(operation==='creativeReview'){
    if(!['accepted','changes requested'].includes(input.decision))throw Error('Choose a creative decision.')
    const review={...receipt,decision:input.decision,reviewer:text(input.reviewer,160)}
    for(const key of ['studio','standalone','appearance','motion','framing','controls','recovery'])review[key]=text(input[key],1000)
    state.creativeReview=review
    return
  }
  if(operation==='retireAsset'){
    const previous=state.assets.find(a=>a.key===input.key)
    if(!previous||previous.sha256!==input.sha256||assets(root).some(a=>a.key===input.key))throw Error('Only an unreferenced asset record can be retired.')
    receipt.reason=text(input.reason)
    receipt.key=input.key
    receipt.sha256=input.sha256
    state.assets=state.assets.filter(a=>a.key!==input.key)
    return
  }
  if(['asset','approveAsset','style'].includes(operation)){
    if(state.stages.find(s=>s.id==='assets').locked)throw Error('Asset stage is locked.')
    if(operation==='style'){
      state.style={...receipt,reference:text(input.reference),units:text(input.units),direction:text(input.direction)}
      return
    }
    const current=fingerprint(root,input.key)
    const previous=state.assets.find(a=>a.key===input.key)
    if(current.sha256!==input.sha256)throw Error('Asset changed. Review its new digest.')
    if(operation==='approveAsset'){
      if(!previous||previous.status||previous.sha256!==current.sha256)throw Error('Record current asset rights first.')
      const scope=input.scope??'local'
      if(!['local','distribution'].includes(scope))throw Error('Choose a permitted use.')
      previous.approval={...receipt,scope,reason:text(input.reason)}
      if(scope==='distribution'){
        previous.approval.evidence=text(input.evidence,1000)
        previous.approval.attribution=text(input.attribution,1000)
      }
      return
    }
    const entry={...current,...receipt}
    for(const name of ['source','rights','contentRevision','provider','cost','rig','materials','lod'])entry[name]=text(input[name],1000)
    state.assets=state.assets.filter(a=>a.key!==entry.key).concat(entry)
    return
  }
  if(operation==='measurement'){
    const {profile,resolution,device}=input
    if(!['performance','balanced','quality'].includes(profile)||!['low','medium','high'].includes(resolution)||
      !['pc','headset'].includes(device))throw Error('Select the tested device, profile and resolution.')
    if(device==='headset'&&input.worn!==true)throw Error('Record headset evidence only after wearing the headset.')
    const entry={...receipt,profile,resolution,device,worn:device==='headset'}
    for(const key of ['hardware','build','scene','actions','report','observations'])entry[key]=text(input[key],1000)
    state.measurements??=[]
    state.measurements.push(entry)
    return
  }
  if(operation==='issue'){
    if(!['low','medium','high','critical'].includes(input.severity))throw Error('Choose a severity.')
    const issue={...receipt,id:state.issues.length+1,severity:input.severity,status:'candidate',attempts:[]}
    for(const name of ['location','expected','actual','steps','contentRevision'])issue[name]=text(input[name])
    state.issues.push(issue)
    return
  }
  if(operation==='triage'){
    const issue=state.issues.find(i=>i.id===input.id)
    if(!issue)throw Error('Unknown issue.')
    const next={candidate:['accepted','declined'],accepted:['retest'],retest:['verified','retry'],retry:['retest']}
    if(!next[issue.status]?.includes(input.status))throw Error('Invalid feedback transition.')
    if(input.status==='retry'&&issue.attempts.filter(a=>a.status==='retry').length>=1)throw Error('Retry limit reached. Diagnose the failure before proposing new work.')
    issue.attempts.push({...receipt,status:input.status,note:text(input.note)})
    issue.status=input.status
    return
  }
  throw Error('Unknown record type.')
}
module.exports={assets,fingerprint,records}
