import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {creation} from '../creation.cjs'

// Stage a pinned build outside the generated game. Never pass the browser a
// mutable external manifest or state that the IDE owns rights to these files.
function verified(file,limit,digest,size){
  const stat=fs.lstatSync(file)
  if(!stat.isFile()||path.relative(file,fs.realpathSync(file))||stat.size>limit||
    (size!==undefined&&stat.size!==size))throw Error('Expected an unlinked cast file within the declared size limit.')
  const data=fs.readFileSync(file)
  if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Cast digest mismatch for '+path.basename(file))
  return data
}

export async function stageRelayCast(root,workspace,file,digest){
  if(!file||!path.isAbsolute(file)||path.basename(file)!=='manifest.json'||!/^[a-f0-9]{64}$/.test(digest))
    throw Error('Supply the absolute manifest.json path and its reviewed SHA-256.')
  const raw=verified(file,2*1024*1024,digest)
  const build=JSON.parse(raw)
  if(!Array.isArray(build.entries)||build.entries.length>256)throw Error('Expected a bounded Avatarium build.')
  const production=createRequire(path.join(root,'package.json')).resolve('@morvillestudios/maverick/production')
  const {castEntry}=await import(pathToFileURL(production))
  const actors=build.entries.filter(entry=>entry.lod==='gameplay').map(entry=>castEntry(build,entry.id,'gameplay'))
  if(actors.length!==2||actors[0].sha256===actors[1].sha256)
    throw Error('Signal Run needs two distinct gameplay models, player first and patrol second.')
  const selected=[...actors]
  if(build.entries.some(e=>e.id===actors[0].id&&e.lod==='crowd'))
    selected.push(castEntry(build,actors[0].id,'crowd'))
  const dir=fs.mkdtempSync(path.join(workspace,'cast-'))
  for(const entry of selected){
    const bytes=verified(path.join(path.dirname(file),entry.file),47*1024*1024,entry.sha256,entry.bytes)
    fs.writeFileSync(path.join(dir,entry.file),bytes,{flag:'wx'})
  }
  const manifest=path.join(dir,'manifest.json')
  fs.writeFileSync(manifest,raw,{flag:'wx'})
  return {manifest,actors,crowd:selected[2],digest,revision:build.revision,project:build.projectId}
}

// The Actions samples use a crouched stance. Keep conventional bindings
// whenever present. This choice belongs only to the disposable pilot.
export function relayMotion(entry){
  const names=entry.clips.map(c=>c.name)
  const clip=name=>names.find(v=>v.toLowerCase()===name.toLowerCase())
  const crouched=!clip('idle')&&!clip('walk')&&clip('crouch')&&clip('crouchWalk')
  const roles={idle:crouched?'crouch':'idle',walk:crouched?'crouchWalk':'walk',
    run:clip('run')?'run':'sprint',jump:'jump'}
  return Object.fromEntries(Object.entries(roles).map(([key,name])=>[key,clip(name)]).filter(([,value])=>value))
}

export function recordRelayCast(root,cast){
  const rights='Private local review only. Distribution rights and creative signoff pending.'
  const first=creation(root,{mode:'ask'})
  if(first.state.assets.length||first.state.style||first.state.brief.brief!=='Signal Run')
    throw Error('Record sample provenance only in a fresh Signal Run fixture.')
  function record(change){
    const {project,version}=creation(root,{mode:'ask'})
    const request={projectId:project.id,revision:project.revision,version,...change}
    creation(root,{...request,mode:'plan'},{owner:false})
    creation(root,{...request,mode:'act',approved:true},{owner:false})
  }
  for(const entry of cast.actors){
    record({operation:'asset',key:'model:'+entry.sha256,sha256:entry.sha256,
      source:cast.project+' / '+entry.file,rights,contentRevision:cast.revision,
      provider:'Avatarium',cost:'Existing build, no new generation',
      rig:entry.rigProfile+' v'+entry.rigVersion,lod:entry.lod,
      materials:Number.isInteger(entry.materials)?entry.materials+' GLB materials':'Review imported GLB materials'})
  }
  record({operation:'style',reference:'CAST-REVIEW.json and public/room.json. Private review candidates only.',
    units:'Room coordinates in metres. Preserve the scale of the imported rigs.',
    direction:'Snow against the anime-shaded training room. Keep the teal cue and dark navy HUD clear of the player and patrol. Review contrast and camera framing.'})
  const models=cast.actors.map(({id,file,bytes,sha256,rigProfile,lod})=>({id,file,bytes,sha256,rigProfile,lod}))
  const review={rights,manifest:cast.digest,project:cast.project,revision:cast.revision,models}
  fs.writeFileSync(path.join(root,'CAST-REVIEW.json'),JSON.stringify(review,null,2)+'\n',{flag:'wx'})
  fs.copyFileSync(new URL('../../LICENSE',import.meta.url),path.join(root,'LICENSE-IDE.txt'),fs.constants.COPYFILE_EXCL)
  fs.copyFileSync(new URL('./fixtures/room/SIGNAL-RUN.md',import.meta.url),path.join(root,'SIGNAL-RUN.md'),fs.constants.COPYFILE_EXCL)
}
