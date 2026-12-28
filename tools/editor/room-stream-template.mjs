// Generated game glue for the optional Room character bindings.
export const streamSource = `import streamBindings from './room-streams.json'
import {CastLibrary3D,CharacterStream3D,deviceCharacter3D,chooseCharacter3D} from '@morvillestudios/maverick/production'

let library
const streams=new Map()
function releaseStreams(){
  for(const slot of streams.values())slot.stream.dispose()
  streams.clear()
  library?.dispose()
  library=undefined
}
function startStreams(){
  releaseStreams()
  library=new CastLibrary3D(session.view,0)
  for(const actor of room.actors){
    const binding=streamBindings.actors[actor.id]
    if(binding?.asset!==actor.asset)continue
    try{
      const {member,project,revision,build,demand}=binding
      const pack=deviceCharacter3D(build,project,revision,member)
      const stream=new CharacterStream3D(library,pack.manifest,build,async(file,signal)=>{
        const entry=pack.costs.find(e=>e.file===file)
        if(!entry)throw Error('Unknown character model')
        return (await read('models/'+entry.sha256+'.glb',signal)).arrayBuffer()
      },actor.id)
      streams.set(actor.id,{stream,member,pack,demand})
    }catch(error){console.warn('Using fixed actor model',actor.id,error)}
  }
}
function streamActor(actor,views){
  const slot=streams.get(actor.id)
  if(!slot)return actor
  const {stream,member,pack,demand}=slot
  const {id,asset,portrait,...pose}=actor
  slot.pose=pose
  if(!slot.pending&&!slot.failed){
    const screen=projectedDetail3D(actor.position,1,views)
    if(screen){
      const projected=stream.detail(member,screen.distance,0.5)
      const {entry}=chooseCharacter3D(pack,{...demand,current:stream.lod,projected,preference:shell.settings.profile})
      if(entry&&entry.lod!==stream.lod){
        slot.pending=true
        stream.switchTo(member,entry.lod,()=>slot.pose,events.signal).then(next=>{
          if(streams.get(id)!==slot)return
          slot.asset=next.asset
          message.dataset.streamTier=stream.lod
        }).catch(error=>{
          if(streams.get(id)!==slot)return
          slot.failed=true
          console.warn('Keeping last compatible character model',id,error)
        }).finally(()=>{slot.pending=false})
      }
    }
  }
  return slot.asset?{...pose,id,asset:slot.asset}:actor
}
`
