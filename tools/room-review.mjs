import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {roomRequest} from './editor/room-files.cjs'
import {clearance} from './editor/mesh-clearance.mjs'

const file='public/room.json'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')

export function roomReview(root,beforeWrite){
  const retained=new Map()
  function read(){
    for(const name of ['tools/room-files.cjs',file]){
      const absolute=path.join(root,name)
      if(path.relative(absolute,fs.realpathSync(absolute))||!fs.lstatSync(absolute).isFile())
        throw Error('Expected local Room files.')
    }
    const target=path.join(root,file)
    if(fs.statSync(target).size>2*1024*1024)throw Error('Room exceeds review limit.')
    return fs.readFileSync(target)
  }
  function retain({projectId,revision},before,after,change,cast){
    const ids=bytes=>new Set(JSON.parse(bytes).assets.map(asset=>asset.id))
    const old=ids(before),next=ids(after)
    change.inventory={added:[...next].filter(id=>!old.has(id)),removed:[...old].filter(id=>!next.has(id))}
    const token='room-'+randomUUID()
    const preview={projectId,revision,file,token,change,expectedFiles:{[file]:hash(before)},sha256:hash(after)}
    if(retained.size>=8)retained.delete(retained.keys().next().value)
    retained.set(token,{before,after,preview,cast,expires:Date.now()+900000})
    return structuredClone(preview)
  }
  return {
    async inspect(input){
      const bytes=read()
      const {revision}=await roomRequest(root,{kind:'check'})
      if(revision!==hash(bytes))throw Error('Room changed during inspection.')
      const {nodes,actors,assets}=JSON.parse(bytes)
      const result={revision:input.revision,roomRevision:revision,nodes,actors,assets}
      const sample=input.sample
      if(sample){
        if(sample.roomRevision!==revision)throw Error('Review the current Room first.')
        if(!actors.some(a=>a.id===sample.actor)||!assets.some(a=>a.sha256===sample.tier))
          throw Error('Use a saved Room actor and a retained tier digest.')
        result.clearance=clearance(sample,'consumer')
      }
      return result
    },
    async proposeCast(input,grant){
      const bytes=read()
      if(hash(bytes)!==input.roomRevision)throw Error('Review the current Room first.')
      const room=JSON.parse(bytes)
      const cast=await grant.preview(input,room)
      return retain(input,bytes,Buffer.from(JSON.stringify(room,null,2)+'\n'),cast.change,cast)
    },
    async propose(input){
      const bytes=read()
      if(hash(bytes)!==input.roomRevision)throw Error('Review the current Room first.')
      const room=JSON.parse(bytes)
      const matches=[...room.actors,...room.nodes].filter(item=>item.id===input.id)
      if(matches.length!==1)throw Error('Select one known Room actor or node.')
      const item=matches[0]
      const change={id:item.id,from:item.position??[0,0,0],to:input.position}
      if(JSON.stringify(change.from)===JSON.stringify(change.to))throw Error('Position unchanged.')
      item.position=input.position
      const after=Buffer.from(JSON.stringify(room,null,2)+'\n')
      await roomRequest(root,{kind:'save',room,revision:input.roomRevision},{preview:true})
      return retain(input,bytes,after,change)
    },
    async apply(input){
      const entry=retained.get(input.token)
      retained.delete(input.token)
      if(!entry||entry.expires<Date.now()||!input.approved||entry.preview.revision!==input.revision||
        entry.preview.projectId!==input.projectId)throw Error('Review this Room proposal again.')
      const {before,after,preview:{change}}=entry
      if(!read().equals(before))throw Error('Room changed after review.')
      if(entry.cast){
        await beforeWrite(input)
        const model=entry.cast.read()
        await roomRequest(root,{kind:'model',hash:change.model,base64:model.toString('base64')})
      }
      const saved=await roomRequest(root,{kind:'save',room:JSON.parse(after),revision:hash(before)},
        {restore:after,beforeWrite:()=>beforeWrite(input)})
      const undo=retain(input,after,before,{id:change.id,from:change.to,to:change.from})
      return {revision:input.revision,roomRevision:saved.revision,file,undo}
    }
  }
}
