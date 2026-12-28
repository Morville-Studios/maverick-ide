import fs from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'

const base=new URL('../skills/',import.meta.url)
export function readSkills(){
  return fs.readdirSync(base).sort().map(name=>{
    if(!/^[a-z][a-z0-9-]*$/.test(name))throw Error('Invalid skill directory.')
    const file='skills/'+name+'/SKILL.md'
    const source=fs.readFileSync(new URL(name+'/SKILL.md',base),'utf8').replaceAll('\r\n','\n')
    const description=source.match(/^description: (.+)$/m)?.[1]
    const uses=[...new Set(source.match(/maverick_ide\.[a-z_]+/g))]
    if(!source.includes('\nname: '+name+'\n')||!description||!uses.length)throw Error('Invalid skill '+file)
    return {name:'maverick_ide.skill.'+name,file,description,uses,sha256:createHash('sha256').update(source).digest('hex'),source}
  })
}

// One explicitly selected workflow per client. Mere discovery is never usage.
export function skillSession(version,record){
  let active
  const skills=readSkills()
  function close(success=false){
    if(!active)return
    const {skill,started,steps}=active
    active=null
    record({id:skill.name,version,sha256:skill.sha256,at:new Date(started).toISOString(),
      success,elapsedMs:Date.now()-started,completedSteps:steps})
  }
  return {
    names:skills.map(skill=>skill.name),
    start(name,available){
      if(active)throw Error('Finish the current skill first.')
      const skill=skills.find(item=>item.name===name)
      if(!skill||!skill.uses.every(id=>available.has(id)))throw Error('Unknown skill or missing launch grant.')
      active={skill,started:Date.now(),steps:0,runId:randomUUID()}
      return {runId:active.runId,skill:name,instructions:skill.source,steps:skill.uses}
    },
    get current(){return active?.runId},
    observe(runId,id,result){
      if(!active||runId!==active.runId||id!==active.skill.uses[active.steps])return
      if(id.endsWith('.run_check')&&result.jobId)return
      if(id.endsWith('.run_scenario')&&!result.result.passed)return
      if(id.endsWith('.playtest')&&(result.diagnostics.exceptions||result.diagnostics.missing||result.diagnostics.blocked))return
      active.steps++
    },
    finish(runId,success){
      if(!active||active.runId!==runId)throw Error('Unknown skill run.')
      if(success&&active.steps!==active.skill.uses.length)throw Error('Complete the workflow steps before reporting success.')
      const skill=active.skill.name
      close(success)
      return {runId,skill,outcome:success?'completed':'stopped'}
    },
    close
  }
}
