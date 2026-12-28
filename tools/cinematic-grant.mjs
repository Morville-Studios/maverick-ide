// IDE-side handoff contract. A grant identifies one reviewed local artifact.
// No provider calls, remote URLs, executable files or generated game logic.
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {projectEngine} from './editor/engine-api.mjs'

const hash=data=>createHash('sha256').update(data).digest('hex')
const identifier=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9._-]{0,99}$/i.test(value)
const stat=file=>fs.lstatSync(file,{throwIfNoEntry:false})
function read(file,limit){
  const info=stat(file)
  if(!info?.isFile()||info.size>limit||path.relative(file,fs.realpathSync(file)))throw Error('Missing, linked or oversized cinematic input.')
  return fs.readFileSync(file)
}
function folder(parent,name,create=false){
  const file=path.join(parent,name)
  if(create&&!stat(file))fs.mkdirSync(file)
  if(stat(file)&&(!stat(file).isDirectory()||path.relative(file,fs.realpathSync(file))))throw Error('Invalid cinematic directory.')
  return file
}
const formats={video:[['webm','mp4'],64*1024*1024],captions:[['vtt'],256*1024],audio:[['wav'],16*1024*1024]}

// Check the file type box and brand slots, excluding the minor version.
// https://mimesniff.spec.whatwg.org/#signature-for-mp4
function videoHeader(name,data){
  if(data.length<16)return false
  if(name==='video.webm')return data.readUInt32BE()===0x1a45dfa3&&data.subarray(0,1024).includes('webm')
  const size=data.readUInt32BE()
  if(size<16||size>data.length||size%4||data.toString('latin1',4,8)!=='ftyp')return false
  for(let offset=8;offset<size;offset+=4){
    if(offset!==12&&data.toString('latin1',offset,offset+3)==='mp4')return true
  }
  return false
}

export function cinematicGrant(root,source){
  if(!path.isAbsolute(source))throw Error('Grant an absolute cinematic manifest.')
  const manifest=()=>read(source,65536)
  const bytes=manifest(),digest=hash(bytes),artifact=JSON.parse(bytes)
  const {schemaVersion,kind,ownerProduct,artifactId,sourceProject,revision,approval,license,createdAt,engine,files}=artifact
  if(schemaVersion!==1||kind!=='cinematic'||ownerProduct!=='Cinemo'||![artifactId,sourceProject,revision].every(identifier)||
    approval?.status!=='approved'||!identifier(approval.evidence)||typeof license!=='string'||!license.trim()||license.length>500||
    !Number.isFinite(Date.parse(createdAt))||engine!==projectEngine(root).manifest.version)
    throw Error('Expected approved cinematic identity, provenance and matching engine version.')
  if(!files?.video||Object.keys(files).some(key=>!Object.hasOwn(formats,key)))throw Error('Unsupported cinematic dependencies.')
  const media=Object.entries(files).map(([role,entry])=>{
    const [extensions,limit]=formats[role]
    const ext=typeof entry?.file==='string'&&/^[a-zA-Z0-9_-]{1,100}\.([a-z0-9]+)$/.exec(entry.file)?.[1]
    if(!Number.isSafeInteger(entry.bytes)||entry.bytes<=0||entry.bytes>limit||!/^[a-f0-9]{64}$/.test(entry.sha256)||
      !extensions.includes(ext))
      throw Error('Use bounded local WebM, MP4, WebVTT or WAV references.')
    return {role,name:role+'.'+ext,bytes:entry.bytes,sha256:entry.sha256}
  })
  const summary={artifactId,sourceProject,revision,manifest:digest,ownerProduct,engine,license,createdAt,evidence:approval.evidence,media}
  function load(){
    if(hash(manifest())!==digest)throw Error('Cinematic manifest changed. Reopen the grant.')
    return media.map(({role,name,bytes,sha256})=>{
      const data=read(path.join(path.dirname(source),files[role].file),bytes)
      if(data.length!==bytes||hash(data)!==sha256)throw Error('Cinematic media changed.')
      if(role==='video'&&!videoHeader(name,data)||
        role==='captions'&&!/^WEBVTT(?:\s|$)/.test(new TextDecoder('utf-8',{fatal:true}).decode(data))||
        role==='audio'&&(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WAVE'))
        throw Error('Unexpected cinematic media header.')
      return [name,data]
    })
  }
  const retained=new Map()
  const destination=(id,create)=>folder(folder(folder(root,'public',create),'cinematics',create),id)
  function retain({projectId,revision},cue,remove){
    const token='cinematic-'+randomUUID()
    const file='public/cinematics/'+cue.id+'/cue.json'
    const record=Buffer.from(JSON.stringify(cue,null,2)+'\n')
    const hashes=Object.fromEntries(media.map(m=>[m.name,m.sha256]))
    hashes['cue.json']=hash(record)
    const preview={projectId,revision,token,file,operation:remove?'remove':'import',hashes,cue,source:summary}
    if(retained.size>=8)retained.delete(retained.keys().next().value)
    retained.set(token,{preview,record,remove,expires:Date.now()+900000})
    return structuredClone(preview)
  }
  return {
    summary,
    preview(input){
      if(input.manifest!==digest||input.artifactId!==artifactId||input.sourceRevision!==revision)throw Error('Review the current cinematic identity.')
      if(stat(destination(input.id,false)))throw Error('Cinematic ID already in use.')
      load()
      const cue={version:1,id:input.id,trigger:input.trigger,artifactId,revision,manifest:digest,
        files:Object.fromEntries(media.map(({role,name})=>[role,name]))}
      return retain(input,cue,false)
    },
    apply(input){
      const entry=retained.get(input.token)
      retained.delete(input.token)
      if(!entry||entry.expires<Date.now()||!input.approved||entry.preview.revision!==input.revision||
        entry.preview.projectId!==input.projectId)throw Error('Review this cinematic proposal again.')
      const {preview:{cue,file,hashes},remove,record}=entry
      const target=destination(cue.id,!remove)
      if(remove){
        const names=fs.readdirSync(target)
        if(names.length!==Object.keys(hashes).length||names.some(name=>!Object.hasOwn(hashes,name)||
          hash(read(path.join(target,name),64*1024*1024))!==hashes[name]))throw Error('Cinematic changed after import.')
        const recovery=folder(folder(root,'.maverick-ide',true),'removed-cinematics',true)
        fs.renameSync(target,path.join(recovery,randomUUID()))
      }else{
        const payload=load()
        fs.mkdirSync(target)
        const created=[]
        try{
          for(const [name,data] of [...payload,['cue.json',record]]){
            const local=path.join(target,name)
            fs.writeFileSync(local,data,{flag:'wx',flush:true})
            created.push(name)
          }
        }catch(error){
          if(stat(target)?.isDirectory())for(const name of created){
            const local=path.join(target,name)
            if(stat(local)?.isFile()&&hash(read(local,64*1024*1024))===hashes[name])fs.unlinkSync(local)
          }
          if(stat(target)?.isDirectory()&&!fs.readdirSync(target).length)fs.rmdirSync(target)
          throw error
        }
      }
      return {revision:input.revision,file,undo:retain(input,cue,!remove)}
    }
  }
}
