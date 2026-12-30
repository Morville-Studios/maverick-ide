import {randomUUID,createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {stopChild} from './browser-session.mjs'
import path from 'node:path'
import fs from 'node:fs'

function canonical(value){
  if(Array.isArray(value))return value.map(canonical)
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]))
  return value
}
export function operations(){
  const receipts=new Map()
  return async function once(name,input,perform){
    const fingerprint=createHash('sha256').update(JSON.stringify(canonical({name,input}))).digest('hex')
    const key=input.idempotencyKey
    const prior=receipts.get(key)
    if(prior){
      if(prior.fingerprint!==fingerprint)throw Error('Idempotency key already belongs to a different operation.')
      return prior.result
    }
    if(receipts.size>=256)throw Error('Session operation limit reached. Review progress before opening another session.')
    const result=Promise.resolve().then(perform)
    receipts.set(key,{fingerprint,result})
    return result
  }
}

// Only direct, bounded, read-oriented development checks are scheduled.
// Build and export keep their existing checked service.
export function checks(root){
  const jobs=new Map()
  const scripts={check:['tools/project.cjs','check'],typecheck:['node_modules/typescript/bin/tsc','--noEmit']}
  function lookup(input){
    const job=jobs.get(input.jobId)
    if(!job||job.projectId!==input.projectId||job.revision!==input.revision)throw Error('Unknown or stale job.')
    return job
  }
  function status(input){
    const {child,timer,stopping,...result}=lookup(input)
    return {...result}
  }
  async function cancel(input){
    const job=lookup(input)
    if(job.status==='running'){
      job.status='cancelling'
      clearTimeout(job.timer)
      job.stopping=stopChild(job.child,true)
    }
    await job.stopping
    return status(input)
  }
  function start({kind,projectId,revision,correlationId}){
    if(!Object.hasOwn(scripts,kind))throw Error('Unsupported background check.')
    if(jobs.size>=64||[...jobs.values()].some(j=>j.child))throw Error('Finish the active check or renew the bounded session.')
    const [script,...args]=scripts[kind]
    const file=path.join(root,script)
    if(path.relative(file,fs.realpathSync(file)))throw Error('External check tool.')
    const jobId=randomUUID()
    const child=spawn(process.execPath,[file,...args],{cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true,detached:process.platform!=='win32'})
    const job={jobId,kind,projectId,revision,correlationId,child,status:'running',output:'',timeoutMs:120000}
    jobs.set(jobId,job)
    job.timer=setTimeout(()=>{
      job.status='timed out'
      job.stopping=stopChild(child,true)
      job.stopping.catch(error=>{job.output=error.message})
    },job.timeoutMs)
    for(const stream of [child.stdout,child.stderr]){
      stream.setEncoding('utf8')
      stream.on('data',chunk=>{job.output=(job.output+chunk).slice(-16000)})
    }
    child.on('error',error=>{job.status='failed';job.output=error.message})
    child.on('close',code=>{
      clearTimeout(job.timer)
      job.child=null
      if(job.status==='cancelling')job.status='cancelled'
      else if(job.status==='running')job.status=code===0?'passed':'failed'
    })
    return status(job)
  }
  return {start,status,cancel,close(){return Promise.all([...jobs.values()].filter(job=>job.child).map(cancel))}}
}
