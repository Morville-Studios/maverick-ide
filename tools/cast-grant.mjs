import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

const hash=data=>createHash('sha256').update(data).digest('hex')
function read(file,limit){
  const stat=fs.lstatSync(file)
  if(!stat.isFile()||path.relative(file,fs.realpathSync(file))||stat.size>limit)
    throw Error('Use an unlinked local cast file within the size limit.')
  return fs.readFileSync(file)
}

// A launch grant names one approved build. Callers select declared members,
// never a directory, an arbitrary file, a URL or a mutable "latest" pointer.
export function castGrant(root,file){
  if(!path.isAbsolute(file)||path.basename(file)!=='manifest.json')throw Error('Grant an absolute cast manifest.json.')
  const manifest=()=>read(file,2*1024*1024)
  const initial=manifest()
  const build=JSON.parse(initial)
  if(build.format!=='avatarium.glb-build'||build.formatVersion!==1||!Array.isArray(build.entries)||
    !build.entries.length||build.entries.length>256)throw Error('Expected a bounded Avatarium character build.')
  const sha256=hash(initial)
  const summary={projectId:build.projectId,revision:build.revision,sha256,
    entries:build.entries.map(({id,lod,bytes,sha256})=>({id,lod,bytes,sha256}))}
  const production=createRequire(path.join(root,'package.json')).resolve('@morvillestudios/maverick/production')
  function checked(entry){
    if(hash(manifest())!==sha256)throw Error('Granted character manifest changed. Open a new grant.')
    const data=read(path.join(path.dirname(file),entry.file),47*1024*1024)
    if(entry.bytes!==data.length||hash(data)!==entry.sha256)throw Error('Character file changed.')
    return data
  }
  return {summary,async preview(input,room){
    if(input.manifest!==sha256)throw Error('Review the approved manifest digest first.')
    const engine=await import(pathToFileURL(production))
    if(build.projectId!==input.castProject||build.revision!==input.castRevision)throw Error('Unexpected character build.')
    // Manual exports select an explicit member and tier. Never downgrade
    // a malformed device pack to a manual selection.
    let pack,entry
    if('deviceProfile' in build||'characters' in build){
      if(!engine.deviceCharacter3D)throw Error('This game needs device character support. Review the engine pin.')
      if(!build.deviceProfile||!Array.isArray(build.characters))throw Error('Incomplete device character build.')
      pack=engine.deviceCharacter3D(build,input.castProject,input.castRevision,input.member)
      entry=pack.costs.find(e=>e.lod===input.lod)
    }else{
      if(!engine.castEntry)throw Error('This game needs cast support. Review the engine pin.')
      entry=engine.castEntry(build,input.member,input.lod)
    }
    if(!entry||!/^[-\w]+(?:\.\w+)?\.glb$/.test(entry.file))throw Error('Invalid or unavailable tier.')
    const data=checked(entry)
    const info=engine.inspectGLB(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
    const previous=room.actors.find(a=>a.id===input.actor)
    if(!!previous!==input.replace)throw Error('Review the existing actor before replacement.')
    if(!previous&&room.nodes.some(n=>n.id===input.actor))throw Error('Actor ID already in use.')
    const asset='glb-'+entry.sha256
    if(previous?.asset===asset)throw Error('The actor already uses this model.')
    const actor=previous?{...previous,asset}:{id:input.actor,position:[0,0,0],control:'static',asset}
    for(const clip of entry.clips)if(!info.clips.includes(clip.name))throw Error('Missing declared clip '+clip.name)
    for(const name of ['idle','walk','run','jump']){
      if(actor[name]&&!info.clips.includes(actor[name]))throw Error('Missing actor clip '+actor[name])
      if(!previous&&info.clips.includes(name))actor[name]=name
    }
    if(previous)room.actors[room.actors.indexOf(previous)]=actor
    else room.actors.push(actor)
    if(!room.assets.some(a=>a.id===asset))room.assets.push({id:asset,bytes:entry.bytes,sha256:entry.sha256})
    if(previous&&!room.actors.some(a=>a.asset===previous.asset))room.assets=room.assets.filter(a=>a.id!==previous.asset)
    engine.validateRoom(room)
    const change={id:actor.id,from:previous??null,to:actor,manifest:sha256,license:input.license,
      castProject:build.projectId,castRevision:build.revision,member:entry.id,lod:entry.lod,rig:entry.rigProfile,
      rigVersion:entry.rigVersion,bytes:entry.bytes,model:entry.sha256,clips:info.clips,
      materials:pack?.manifest.variants.find(v=>v.member===entry.id)?.materials??[],
      review:'Check material appearance, binding references and rights in Room Studio and Creation plan.'}
    return {change,read:()=>checked(entry)}
  }}
}
