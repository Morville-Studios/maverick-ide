import {spawn,execFile} from 'node:child_process'
import {once} from 'node:events'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'

// Restrict forced shutdown to the live child we launched. On POSIX the child
// owns a new process group. Windows can address the tree by its root PID.
export async function stopChild(child, group=false){
  if(!child.pid||child.exitCode!==null||child.signalCode!==null)return
  if(process.platform==='win32'){
    await new Promise(resolve=>execFile(path.join(process.env.SystemRoot,'System32','taskkill.exe'),
      ['/PID',String(child.pid),'/T','/F'],{windowsHide:true,timeout:4000},resolve))
    if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')
  }else if(group){
    try{process.kill(-child.pid,'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}
  }else child.kill('SIGKILL')
  // Start the exit budget *after* taskkill returns. On busy Windows hosts
  // enumerating the tree alone can exhaust an earlier exit timer.
  if(child.exitCode===null&&child.signalCode===null){
    await once(child,'exit',{signal:AbortSignal.timeout(15000)})
  }
}

const owners=new Set()
async function interrupt(signal){
  const results=await Promise.allSettled([...owners].map(close=>close()))
  for(const result of results)if(result.status==='rejected')console.error(result.reason)
  process.exit(signal==='SIGINT'?130:143)
}
const signals=['SIGINT','SIGTERM']
function track(close){
  if(!owners.size)for(const signal of signals)process.once(signal,interrupt)
  owners.add(close)
  return ()=>{
    owners.delete(close)
    if(!owners.size)for(const signal of signals)process.off(signal,interrupt)
  }
}

// A unique profile and the endpoint announced by this child identify the
// owned browser. Never connect to a pre-existing local debugging port.
export async function browserSession(binary,ff=false,{signal,flags=[],url='about:blank',timeoutMs=30000}={}){
  if(process.env.MAVERICK_QA_PORTABLE==='1')throw Error('Portable verification cannot launch a browser.')
  signal?.throwIfAborted()
  const startup=AbortSignal.timeout(timeoutMs)
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'maverick-browser-'))
  async function remove(){
    // Retry the owned root, never recursively multiply retry delays at
    // every level of Chromium's cache while Windows releases file handles.
    // Edge can retain Default/load_statistics.db after process exit under load.
    const deadline=Date.now()+(process.platform==='win32'?30000:12000)
    for(;;){
      try{return await fs.promises.rm(profile,{recursive:true,force:true})}
      catch(error){
        if(Date.now()>=deadline||!['EBUSY','EPERM','EACCES','ENOTEMPTY'].includes(error.code))throw error
        await wait(250)
      }
    }
  }
  const args=ff?['-headless','-no-remote','-profile',profile,'--remote-debugging-port','0']:
    ['--headless=new','--edge-skip-compat-layer-relaunch','--no-first-run','--disable-background-networking',
      ...flags,'--user-data-dir='+profile,'--remote-debugging-port=0']
  let child,socket,closing
  try{
    child=spawn(binary,[...args,url],{windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']})
  }catch(error){await remove();throw error}
  const ended=new AbortController()
  const closed=new Promise(resolve=>child.once('close',()=>{ended.abort(Error('Browser closed'));resolve()}))
  child.on('error',error=>ended.abort(error))
  child.once('exit',code=>ended.abort(Error('Browser exited '+code)))
  const deadline=AbortSignal.any([startup,ended.signal,...(signal?[signal]:[])])
  const untrack=track(close)
  const abort=()=>{close().catch(error=>console.error('Browser cleanup failed',error))}
  signal?.addEventListener('abort',abort,{once:true})
  function close(){
    return closing??=(async()=>{
      try{
        if(socket?.readyState===WebSocket.OPEN){
          try{socket.send(JSON.stringify({id:2147483647,method:ff?'browser.close':'Browser.close',params:{}}))}catch{}
          await Promise.race([closed,wait(8000,undefined,{ref:false})])
        }
        socket?.close()
        await stopChild(child,true)
        // 'exit' and 'close' are distinct. A shared writer can keep pipes
        // open after the browser exits. We only read them for discovery.
        child.stdout.destroy()
        child.stderr.destroy()
        await Promise.race([closed,wait(5000,undefined,{ref:false}).then(()=>{throw Error('Browser streams did not close')})])
      }finally{
        signal?.removeEventListener('abort',abort)
        try{await remove()}finally{untrack()}
      }
    })()
  }
  let address
  for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{
    const match=/listening on (ws:\/\/[^\s]+)/i.exec(String(data))
    if(match)address=match[1]
  })
  try{
    while(!address)await wait(50,undefined,{signal:deadline})
    if(ff)address=new URL('/session',address).href
    else{
      const list='http://'+new URL(address).host+'/json/list'
      let tab
      while(!tab){
        const response=await fetch(list,{signal:deadline})
        if(!response.ok)throw Error('Browser tab list unavailable')
        tab=(await response.json()).find(p=>p.type==='page'&&p.webSocketDebuggerUrl)
        if(!tab)await wait(100,undefined,{signal:deadline})
      }
      address=tab.webSocketDebuggerUrl
    }
    socket=new WebSocket(address)
    await once(socket,'open',{signal:deadline})
    deadline.throwIfAborted()
    return {socket,close,profile,pid:child.pid}
  }catch(error){
    const reason=deadline.reason??error
    await close()
    throw reason
  }
}
