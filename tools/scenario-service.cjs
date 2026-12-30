'use strict'
const {execFile}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
async function scenarioService(root,input,signal){
  if(!fs.existsSync(path.join(root,'tools/playtest.mjs')))throw Error('This game has no tools/playtest.mjs registration.')
  if(!input||JSON.stringify(input).length>80000)throw Error('Invalid or oversized scenario.')
  signal?.throwIfAborted()
  const response=await new Promise((resolve,reject)=>{
    const child=execFile(process.execPath,[__filename],{
      cwd:root,encoding:'utf8',timeout:15000,maxBuffer:1024*1024,windowsHide:true,
      // A named write finishes once dispatched. Only read-only jobs are cancellable.
      signal:input.action==='save'?undefined:signal,
      env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,NODE_ENV:'development'}
    },(error,stdout)=>error?reject(error):resolve(stdout))
    child.stdin.on('error',error=>{if(error.code!=='EPIPE')reject(error)})
    child.stdin.end(JSON.stringify(input))
  })
  const result=JSON.parse(response)
  if(result.error)throw Error(result.error)
  return result.data
}
if(require.main===module){
  console.log=console.error
  import('./scenarios.mjs').then(({scenarios})=>scenarios(process.cwd(),JSON.parse(fs.readFileSync(0,'utf8'))))
    .then(data=>process.stdout.write(JSON.stringify({data})))
    .catch(error=>process.stdout.write(JSON.stringify({error:error.message})))
}
module.exports={scenarioService}
