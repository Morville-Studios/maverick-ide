import {randomUUID,createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const commands=['inspect','play','pause','step','stop']

// One explicitly shared tab per open game. Never resend an unacknowledged step.
export function roomControl(root){
  let owner,seen=0,pending,closed=false
  function release(){
    owner=undefined
    pending?.reject(Error('Room control revoked.'))
  }
  function check(revision){
    const file=path.join(root,'public/room.json')
    if(!/^[a-f0-9]{64}$/.test(revision)||path.relative(file,fs.realpathSync(file))||
      createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==revision)
      throw Error('Saved Room changed. Reopen and inspect it first.')
  }
  return {
    close(){closed=true;release()},
    request({command,roomRevision},signal){
      signal?.throwIfAborted()
      if(closed||!owner||Date.now()-seen>5000)throw Error('Enable agent controls in an open Room Studio tab.')
      if(!commands.includes(command)||pending)throw Error('Invalid or concurrent Room control.')
      check(roomRevision)
      return new Promise((resolve,reject)=>{
        const id=randomUUID(),expires=Date.now()+4000
        const timer=setTimeout(()=>pending?.reject(Error('Room control timed out. Inspect before retrying.')),4000)
        const cancel=()=>pending?.reject(Error('Room control cancelled.'))
        function finish(fn,value){
          clearTimeout(timer)
          signal?.removeEventListener('abort',cancel)
          pending=undefined
          fn(value)
        }
        pending={id,command,roomRevision,expires,resolve:value=>finish(resolve,value),reject:error=>finish(reject,error)}
        signal?.addEventListener('abort',cancel,{once:true})
      })
    },
    poll({tab,action,ack}){
      if(closed||typeof tab!=='string'||!/^[a-f0-9-]{36}$/.test(tab))throw Error('Invalid tab.')
      if(action==='share'){
        if(owner&&owner!==tab&&Date.now()-seen<5000)throw Error('Another Room tab already has control.')
        release()
        owner=tab
      }
      if(owner!==tab)throw Error('Room control is no longer shared.')
      if(action==='release'){release();return {}}
      if(!['share','poll'].includes(action))throw Error('Invalid tab operation.')
      seen=Date.now()
      if(ack&&pending?.id===ack.id&&pending?.sent){
        const {tick,running,actors,nodes,revision}=ack
        const count=n=>Number.isSafeInteger(n)&&n>=0
        try{
          check(pending.roomRevision)
          if(ack.refused||Date.now()>pending.expires||revision!==pending.roomRevision||
            ![tick,actors,nodes].every(count)||typeof running!=='boolean')
            throw Error('Room busy, stale or unsaved. Review the tab before retrying.')
          pending.resolve({command:pending.command,roomRevision:revision,tick,running,actors,nodes})
        }catch(error){pending.reject(error)}
      }
      if(!pending||pending.sent)return {}
      const {id,command,roomRevision,expires}=pending
      pending.sent=true
      return {id,command,roomRevision,expires}
    }
  }
}
