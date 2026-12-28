'use strict'
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
function scenarioService(root,input){
  if(!fs.existsSync(path.join(root,'tools/playtest.mjs')))throw Error('This game has no tools/playtest.mjs registration.')
  if(!input||JSON.stringify(input).length>80000)throw Error('Invalid or oversized scenario.')
  const response=execFileSync(process.execPath,[__filename],{
    cwd:root,input:JSON.stringify(input),encoding:'utf8',timeout:15000,maxBuffer:1024*1024,
    env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,NODE_ENV:'development'},
    stdio:['pipe','pipe','pipe'],windowsHide:true})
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
