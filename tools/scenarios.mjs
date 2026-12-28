import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {runScenario,validateContract} from './editor/scenario-runner.mjs'
import {projectEngine} from './editor/engine-api.mjs'

function local(root,key){
  const file=path.join(root,key)
  if(path.relative(file,fs.realpathSync(file)))throw Error('External debug paths are not allowed.')
  return file
}
export function scenarioRevision(root){
  const hash=createHash('sha256')
  const visit=relative=>{
    const file=local(root,relative)
    if(fs.statSync(file).isDirectory()){
      for(const name of fs.readdirSync(file).sort())visit(path.join(relative,name))
    }else{
      hash.update(relative.replaceAll('\\','/')).update('\0').update(createHash('sha256').update(fs.readFileSync(file)).digest())
    }
  }
  for(const relative of ['maverick.project.json','tools/playtest.mjs','src','public']){
    if(fs.existsSync(path.join(root,relative)))visit(relative)
  }
  return hash.digest('hex')
}
export async function scenarios(root,input){
  const file=local(root,'tools/playtest.mjs')
  const game=createRequire(path.join(root,'package.json'))
  const engine=projectEngine(root).manifest.version
  const projectId=JSON.parse(fs.readFileSync(local(root,'maverick.project.json'))).projectId
  const version=scenarioRevision(root)
  const registration=await import(pathToFileURL(file).href+'?v='+version)
  const contract=validateContract(registration.contract)
  const folder=path.join(root,'.maverick-ide/scenarios')
  for(const relative of ['.maverick-ide','.maverick-ide/scenarios']){
    if(fs.existsSync(path.join(root,relative)))local(root,relative)
  }
  const saved=fs.existsSync(folder)?fs.readdirSync(folder).filter(n=>/^[a-z][a-z0-9-]{0,49}\.json$/.test(n)).map(n=>n.slice(0,-5)):[]
  if(input.action==='list')return {projectId,version,engine,contract,saved}
  if(input.version!==version||input.projectId!==projectId)throw Error('Stale scenario scope. Reload the game contract.')
  if(!['run','save','replay'].includes(input.action))throw Error('Unknown scenario operation.')
  const name=input.name
  if(input.action!=='run'&&(typeof name!=='string'||!/^[a-z][a-z0-9-]{0,49}$/.test(name)))throw Error('Choose a lowercase scenario ID.')
  let scenario=input.scenario,baseline
  if(input.action==='replay'){
    const record=JSON.parse(fs.readFileSync(local(root,'.maverick-ide/scenarios/'+name+'.json')))
    if(record.engine!==engine||record.version!==version||record.projectId!==projectId)
      throw Error('Scenario revision differs. Review the new build before recording another run.')
    scenario=record.scenario
    baseline=record.result
    if(!baseline?.state)throw Error("Missing saved scenario result.")
  }
  if(!scenario||JSON.stringify(scenario).length>64000)throw Error('Missing or oversized scenario.')
  const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
  let checkpoints,trace
  const result=runScenario(game('@morvillestudios/maverick'),registration,scenario,frames=>{
    if(input.trace===true&&input.action==='run'&&JSON.stringify(frames).length<=250000)trace=frames
    checkpoints=frames.map(({tick,state})=>({tick,hash:digest(state)}))
  })
  if(input.action==='save')result.checkpoints=checkpoints
  if(baseline){
    const saved=baseline.checkpoints
    result.comparison=saved?'recorded checkpoints':'legacy final state'
    const mismatch=saved&&checkpoints.find(({tick,hash},i)=>saved[i]?.tick!==tick||saved[i]?.hash!==hash)
    if(mismatch||saved&&saved.length!==checkpoints.length||digest(baseline.state)!==digest(result.state)){
      const tick=mismatch?.tick??result.log.length
      if(!result.divergence||tick<result.divergence.tick)result.divergence={tick,source:'saved recording'}
      result.passed=false
    }
  }
  if(JSON.stringify(result).length>500000)throw Error('Scenario output exceeds 500 kB.')
  if(input.action==='save'){
    if(!input.approved)throw Error('Confirm the named local test.')
    fs.mkdirSync(folder,{recursive:true})
    fs.writeFileSync(path.join(folder,name+'.json'),JSON.stringify({version,engine,projectId,scenario,result},null,2)+'\n',{flag:'wx'})
  }
  return {scenario,result,version,projectId,engine,trace}
}
