import {createAssetImportBundle} from './editor/asset-project.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {openManagedProject,readManagedScene,createSceneOperation} from './editor/managed-project.mjs'
import {openCodeProject,readCodeSource,createCodeSaveBundle} from './editor/code-project.mjs'
import {editorView,translateElements} from './editor/scene-hierarchy.mjs'

const hash=data=>createHash('sha256').update(data).digest('hex')
function local(dir,name){
  if(!name||name==='.'||name==='..'||/[\\/:\0]/.test(name))throw Error('Invalid project path.')
  const file=path.join(dir,name)
  if(fs.lstatSync(file).isSymbolicLink())throw Error('External project link.')
  return file
}
export function directory(dir){
  return {
    async getDirectoryHandle(name){return directory(local(dir,name))},
    async getFileHandle(name){
      const file=local(dir,name)
      return {async getFile(){
        if(fs.statSync(file).size>4*1024*1024)throw Error('File exceeds review size limit.')
        return new Blob([fs.readFileSync(file)])
      }}
    },
    async *entries(){
      for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
        if(entry.isSymbolicLink())throw Error('External source link.')
        yield [entry.name,entry.isDirectory()?{kind:'directory',...directory(local(dir,entry.name))}:{kind:'file'}]
      }
    }
  }
}
function diff(before,after){
  const a=before.toString().split('\n'),b=after.toString().split('\n')
  let first=0,tail=0
  while(first<a.length&&a[first]===b[first])first++
  while(tail<Math.min(a.length,b.length)-first&&a.at(-1-tail)===b.at(-1-tail))tail++
  const change={line:first+1,removed:a.slice(first,a.length-tail),added:b.slice(first,b.length-tail)}
  if(JSON.stringify(change).length>64000)throw Error('Split this change into smaller proposals.')
  return change
}
export function reviewSession(root){
  const api=()=>createRequire(import.meta.url)(path.join(root,'tools/project.cjs'))
  const retained=new Map()
  function retain(bundle,before,operation){
    const {path:file,contentBase64}=bundle.writes[0]
    const after=Buffer.from(contentBase64,'base64')
    if(hash(before)!==bundle.expectedFiles[file])throw Error('Source changed during preview.')
    if(after.equals(before))throw Error('No changes to review.')
    const token=randomUUID()
    const preview={token,operation,projectId:bundle.index.projectId,revision:bundle.expectedRevision,
      file,expectedFiles:{...bundle.expectedFiles},change:diff(before,after)}
    if(retained.size>=12)retained.delete(retained.keys().next().value)
    retained.set(token,{bundle,before,after,preview,expires:Date.now()+15*60*1000})
    return structuredClone(preview)
  }
  function retainAsset(bundle,reverse,resource){
    const token=randomUUID()
    const preview={token,operation:bundle.writes.length?'import':'undo-import',projectId:bundle.index.projectId,
      revision:bundle.expectedRevision,file:resource.asset,resource,expectedFiles:bundle.expectedFiles,
      writes:bundle.writes.map(({path,contentBase64})=>({path,sha256:hash(Buffer.from(contentBase64,'base64'))})),
      deletes:bundle.deletes}
    if(retained.size>=12)retained.delete(retained.keys().next().value)
    retained.set(token,{bundle,reverse,preview,expires:Date.now()+15*60*1000})
    return structuredClone(preview)
  }
  async function proposeAsset(input){
    const project=await openManagedProject(directory(root))
    if(input.projectId!==project.index.projectId||input.revision!==project.revision)throw Error('Stale import scope.')
    const bytes=Buffer.from(input.content,'base64')
    if(bytes.toString('base64')!==input.content||hash(bytes)!==input.sha256)throw Error('Asset bytes differ from the reviewed hash.')
    if(!input.license.trim())throw Error('Provide a license reference.')
    const file=new File([bytes],input.filename,{type:{spritesheet:'image/png',sound:'audio/wav',font:'font/ttf'}[input.kind]})
    const bundle=await createAssetImportBundle(project,input.kind,input.id,file,input.license)
    if(bundle.schemaVersion!==2||bundle.deletes.length||bundle.writes.some(w=>bundle.expectedFiles[w.path]!==null))
      throw Error('Import needs new files and a checked version 2 bundle.')
    const resource=bundle.index.resources.find(item=>item.id===input.id&&item.kind===input.kind)
    const expectedFiles=Object.fromEntries(bundle.writes.map(w=>[w.path,hash(Buffer.from(w.contentBase64,'base64'))]))
    return retainAsset(bundle,{schemaVersion:2,expectedFiles,index:project.index,writes:[],deletes:Object.keys(expectedFiles)},resource)
  }
  async function propose(input){
    const code=input.operation==='code'
    const project=await (code?openCodeProject:openManagedProject)(directory(root))
    if(input.revision!==project.revision||input.projectId!==project.index.projectId)throw Error('Stale project. Reopen before proposing changes.')
    let bundle
    if(code){
      const {source}=await readCodeSource(project,input.file)
      if(!input.search||typeof input.search!=='string'||typeof input.replacement!=='string'||
        source.split(input.search).length!==2)throw Error('Select a unique source excerpt to replace.')
      bundle=createCodeSaveBundle(project,input.file,source.replace(input.search,()=>input.replacement))
    }else if(input.operation==='translate'){
      const data=await readManagedScene(project,input.scene)
      if(!Array.isArray(input.names)||!input.names.length||input.names.length>100)throw Error('Select 1–100 scene objects.')
      const {locked}=editorView(data)
      if(input.names.some(name=>locked.has(name)))throw Error('Selection contains a locked object.')
      bundle=createSceneOperation(project,input.scene,translateElements(data,input.names,input.dx,input.dy))
    }else throw Error('Unsupported review operation.')
    const file=bundle.writes[0].path
    return retain(bundle,fs.readFileSync(file.split('/').reduce(local,root)),input.operation)
  }
  function apply({token,approved,revision,projectId}){
    const entry=retained.get(token)
    if(!entry||entry.expires<Date.now())throw Error('Expired or unknown proposal. Request a new preview.')
    if(approved!==true||revision!==entry.preview.revision||projectId!==entry.preview.projectId)
      throw Error('Approve the reviewed project and revision explicitly.')
    retained.delete(token)
    const {bundle,before,after,preview}=entry
    const next=api().applyOperation(root,bundle)
    const file=preview.file
    if(entry.reverse){
      const undo=retainAsset({...entry.reverse,expectedRevision:next},bundle,preview.resource)
      return {revision:next,file,undo}
    }
    const undo=retain({...bundle,expectedRevision:next,expectedFiles:{[file]:hash(after)},
      writes:[{path:file,contentBase64:before.toString('base64')}]},after,'undo')
    return {revision:next,file,undo}
  }
  return {propose,proposeAsset,apply}
}
