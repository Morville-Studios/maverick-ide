import {execFile} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const engineName='@morvillestudios/maverick'
const cliCommands=['benchmark','limits','compare','audit']
const apiCommands=['presets','draft','compatibility','scenery']
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))

function local(root,relative){
  const file=path.join(root,relative)
  if(path.relative(file,fs.realpathSync(file))||!fs.statSync(file).isFile())
    throw Error('Expected a regular project file without directory links.')
  return file
}
function input(root,name,extension){
  if(typeof name!=='string'||!name.endsWith(extension)||name.length>512||
    /[\\:\x00-\x1f]/.test(name)||name.split('/').some(s=>!s||s==='.'||s==='..'||/^node_modules$/i.test(s)))
    throw Error('Use a project-relative '+extension+' file with forward slashes.')
  const file=local(root,name)
  if(fs.statSync(file).size>8*1024*1024)throw Error('Limit each analysis input to 8 MiB.')
  return file
}
function label(value){
  if(typeof value!=='string'||!value.trim()||value.length>120||/[\x00-\x1f]/.test(value))
    throw Error('Supply a preset or calibration name of up to 120 characters.')
  return value.trim()
}

// The trusted caller owns the session/execute grant. Never resolve a missing
// package by walking up into the IDE or asking npx to install one.
export async function analyzeGame(directory,options,signal){
  const root=fs.realpathSync(directory)
  const {command,file,other,preset,scenario,calibration}=options
  if(![...cliCommands,...apiCommands].includes(command))throw Error('Unknown analysis command.')
  const game=read(local(root,'package.json'))
  const pin=game.devDependencies?.[engineName]??game.dependencies?.[engineName]
  const base='node_modules/'+engineName+'/'
  const pkg=read(local(root,base+'package.json'))
  if(pkg.name!==engineName||pkg.version!==pin||!pkg.exports?.['./analysis']||pkg.bin?.['maverick-check']!=='tools/analysis.mjs')
    throw Error('This check needs the game’s exact installed Maverick pin with /analysis and maverick-check (1.2.1).')
  const qualified=options.qualified===true&&['benchmark','presets','limits','audit'].includes(command)
  const filename=input(root,file,['benchmark','presets','scenery'].includes(command)?'.mjs':'.json')
  const args=[command,filename]
  if(command==='compare'||command==='compatibility')args.push(input(root,other,'.json'))
  if(command==='presets')args.push(label(preset),label(other),label(calibration))
  if(command==='benchmark'){
    args.push('--preset='+label(preset))
    if(scenario)args.push('--scenario='+label(scenario))
  }
  if(qualified)args.push('--qualified')
  const cli=cliCommands.includes(command)
  const script=cli?local(root,base+'tools/analysis.mjs'):fileURLToPath(new URL('./game-analysis-worker.mjs',import.meta.url))
  return new Promise((resolve,reject)=>{
    execFile(process.execPath,[script,...args],{
      cwd:root,windowsHide:true,signal,timeout:600000,maxBuffer:4*1024*1024
    },(error,stdout,stderr)=>{
      if(error&&(error.code!==1||!cli)){
        if(signal?.aborted)return reject(Error('Analysis cancelled.'))
        if(error.killed)return reject(Error('Analysis exceeded the time or output limit.'))
        return reject(Error(stderr.trim().slice(0,1000)||'Could not run game analysis.'))
      }
      try{
        // maverick-check uses 1 for failed limits or an unusable comparison.
        const result=JSON.parse(stdout.trim().split('\n').at(-1))
        if(command==='benchmark'&&result.reports.some(r=>r.engine!==pin))
          throw Error('BenchmarkPlan.engine must match the game’s installed pin.')
        const ok=!error&&!result.failures?.length
        resolve({command,engine:pin,qualified,ok,result})
      }catch(cause){reject(cause)}
    })
  })
}
