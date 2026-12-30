import fs from 'node:fs'
import path from 'node:path'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {stopChild} from '../browser-session.mjs'

// Only roots allocated here can be released. A replaced directory belongs
// to someone else, even if it has the same name.
export function temporaryScope(){
  const roots=new Map()
  function directory(prefix){
    const result=fs.mkdtempSync(prefix)
    const root=path.resolve(result)
    roots.set(root,fs.lstatSync(root,{bigint:true}))
    return result
  }
  function dispose(){
    const failures=[]
    for(const [root,identity] of [...roots].reverse()){
      try{
        const current=fs.lstatSync(root,{bigint:true,throwIfNoEntry:false})
        if(current){
          if(!current.isDirectory()||current.dev!==identity.dev||current.ino!==identity.ino)
            throw Error('Temporary directory replaced: '+root)
          fs.rmSync(root,{recursive:true,force:true,maxRetries:1,retryDelay:100})
        }
        roots.delete(root)
      }catch(error){failures.push(error)}
    }
    if(failures.length)throw new AggregateError(failures,'Temporary fixture cleanup failed')
  }
  return {directory,dispose}
}

// On Windows a loaded Vite native module keeps its DLL locked for the life
// of Node. Own the directory outside the process loading the game's Vite.
export async function installedFixture(prefix,run){
  if(process.send && process.env.MAVERICK_FIXTURE_OWNER===String(process.ppid)){
    const [root]=await once(process,'message',{signal:AbortSignal.timeout(30000)})
    process.disconnect()
    if(path.dirname(root)!==path.dirname(prefix)||!root.startsWith(prefix))throw Error('Unexpected fixture location')
    return run(root)
  }
  const scope=temporaryScope()
  try{
    const root=scope.directory(prefix)
    if(process.platform!=='win32')return await run(root)
    const child=fork(process.argv[1],process.argv.slice(2),{
      windowsHide:true,env:{...process.env,MAVERICK_FIXTURE_OWNER:String(process.pid)}
    })
    const abort=new AbortController()
    const cancel=()=>abort.abort()
    process.once('SIGINT',cancel)
    process.once('SIGTERM',cancel)
    try{
      const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(15*60*1000)])
      const closed=once(child,'close',{signal})
      child.send(root)
      const [code]=await closed
      if(code!==0)throw Error('Installed game verification failed with exit '+code)
    }finally{
      process.off('SIGINT',cancel)
      process.off('SIGTERM',cancel)
      await stopChild(child)
    }
  }finally{scope.dispose()}
}
