export {browserSession} from '../browser-session.mjs'
import {Server} from 'node:http'
import {setTimeout as wait} from 'node:timers/promises'

// Try every cleanup even if an earlier one fails. A plain HTTP server closes
// via a callback, while Vite, the hub and browser sessions return promises.
export async function closeResources(...resources){
  const failures=[]
  for(const resource of resources){
    if(!resource)continue
    try{
      const closing=resource instanceof Server
        ? new Promise((resolve,reject)=>resource.close(err=>err&&err.code!=='ERR_SERVER_NOT_RUNNING'?reject(err):resolve()))
        : resource.close()
      if(resource instanceof Server)resource.closeAllConnections()
      else resource.httpServer?.closeAllConnections?.()
      // Browser shutdown has separate bounds for process exit, streams and
      // profile release. Never detach it by racing the server deadline.
      if(resource.socket && resource.profile)await closing
      else await Promise.race([closing,wait(20000,undefined,{ref:false}).then(()=>{throw Error('Timed out closing test server')})])
    }catch(error){failures.push(error)}
  }
  if(failures.length)throw new AggregateError(failures,'Test cleanup failed')
}
