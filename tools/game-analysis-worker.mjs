// Only the helper process imports trusted game modules. The four checker
// commands use the installed CLI directly. These operations are API-only.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [command,file,other,recommended,calibration,timing]=process.argv.slice(2)
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const load=async path=>(await import(pathToFileURL(path).href)).default
async function run(){
  const game=createRequire(resolve('package.json'))
  const api=await import(pathToFileURL(game.resolve('@morvillestudios/maverick/analysis')).href)
  if(command==='scenery'){
    const scenery=api.inspectScenery3D(await load(file))
    return {scenery,findings:api.auditGame([{location:'scenery',scenery}])}
  }
  if(command==='compatibility'){
    const after=read(other)
    return {provisional:true,changes:api.compareGameRequirements(read(file),after,after.profiles)}
  }
  if(command==='draft')return api.draftGameRequirements(read(file))
  if(command!=='presets')throw Error('Unknown analysis operation.')
  const plan=await load(file)
  if(plan.engine!==read('node_modules/@morvillestudios/maverick/package.json').version)
    throw Error('BenchmarkPlan.engine must match the game’s installed pin.')
  if(other===recommended)throw Error('Choose different minimum and recommended presets.')
  if(plan.replay)throw Error('Run ordinary gameplay without a replay callback to measure requirements.')
  const measure=preset=>api.benchmarkGame(plan,preset,undefined,timing==='--qualified')
  const minimum=await measure(other)
  const preferred=await measure(recommended)
  const evidence={calibration,minimum:minimum.reports,recommended:preferred.reports,omitted:minimum.omitted}
  const failures=[...minimum.failures,...preferred.failures]
  let draft=null
  if(!failures.length){
    try{draft=api.draftGameRequirements(evidence)}
    catch(error){failures.push(error.message)}
  }
  return {evidence,draft,provisional:true,failures}
}
try{console.log(JSON.stringify(await run()))}
catch(error){console.error(error.message);process.exitCode=2}
