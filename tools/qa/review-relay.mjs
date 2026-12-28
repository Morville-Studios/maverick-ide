import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {registry} from '../mcp-registry.mjs'
import {creation} from '../creation.cjs'

// Run only against the freshly scaffolded disposable pilot.
export async function reviewRelay(root){
  const client=registry({root,write:true,execute:true})
  const call=(name,input={})=>client.call('maverick_ide.'+name,input)
  const file='src/game/relay.mjs',source=path.join(root,file)
  const original=fs.readFileSync(source,'utf8')
  try{
    const {projectId,revision}=await call('capabilities')
    const scope={projectId,revision}
    const {token}=await call('plan_game',{...scope,brief:{
      brief:'Signal Run',audience:'General',platform:'Desktop web',genre:'Movement puzzle',
      style:'Training room',loop:'Read a cue, move, recover from mistakes and finish six cues.',
      constraints:'Offline',controls:'WASD and Space'
    },features:['Six cues','Checkpoint'],qa:['Miss after cue three and recover']})
    const approval={...scope,approved:true,correlationId:'relay'}
    await call('apply_plan',{...approval,token,idempotencyKey:'brief'})
    const scenario={entry:'relay',seed:7,values:{},
      actions:['D','release','W','release','Jump','release','S','release','A','release','S','release','Jump'],
      expected:{checkpoint:3,attempts:1,progress:6}}
    async function replay(){
      const {version}=await call('list_scenarios',scope)
      return call('run_scenario',{...scope,version,scenario})
    }
    const correct='progress === 3',broken='progress === 4'
    fs.writeFileSync(source,original.replace(correct,broken))
    const failed=await replay()
    assert.equal(failed.result.passed,false)
    assert.equal(failed.result.state.checkpoint,0)
    const issue={location:file,contentRevision:failed.version,severity:'high',
      steps:'Replay relay seed 7 with '+scenario.actions.join(', '),
      expected:'Keep checkpoint 3 after the miss and finish all six cues.',
      actual:'Checkpoint '+failed.result.state.checkpoint+', progress '+failed.result.state.progress}
    const candidate=await call('plan_game',{...scope,issue})
    const report=await call('apply_plan',{...approval,token:candidate.token,idempotencyKey:'checkpoint'})
    const [entry]=report.state.issues
    assert.equal(entry.status,'candidate')
    assert.equal(entry.actor,'agent')
    // Simulate the separate owner's decisions only in the disposable fixture.
    function triage(status,note){
      const {version}=creation(root,{mode:'ask'})
      const request={...scope,version,operation:'triage',id:entry.id,status,note}
      creation(root,{...request,mode:'plan'})
      creation(root,{...request,mode:'act',approved:true})
    }
    triage('accepted','Reproduced the checkpoint reset after cue three.')
    const fix=await call('propose_logic',{...scope,file,search:broken,replacement:correct})
    const applied=await call('apply_bundle',{...approval,token:fix.token,idempotencyKey:'repair'})
    triage('retest','Check the proposed repair and its inverse.')
    assert.equal((await replay()).result.passed,true)
    await call('apply_bundle',{...approval,revision:applied.revision,token:applied.undo.token,idempotencyKey:'undo'})
    assert.equal((await replay()).result.passed,false)
    assert.equal(fs.readFileSync(source,'utf8'),original.replace(correct,broken))
    triage('retry','Undo reproduced the reset. Restore the checkpoint manually.')
    fs.writeFileSync(source,original)
    triage('retest','Replay seed 7 with the restored rule.')
    const fixed=await replay()
    assert.equal(fixed.result.passed,true)
    assert.equal(fixed.result.state.progress,6)
    triage('verified','Six cues completed after the miss on revision '+fixed.version)
  }finally{client.close()}
  const reopened=registry({root})
  try{
    const {projectId,revision}=await reopened.call('maverick_ide.capabilities',{})
    const plan=await reopened.call('maverick_ide.plan_game',{projectId,revision})
    assert.equal(plan.state.brief.brief,'Signal Run')
    const [issue]=plan.state.issues
    assert.equal(issue.status,'verified')
    assert.deepEqual(issue.attempts.map(a=>a.status),['accepted','retest','retry','retest','verified'])
    assert.ok(issue.attempts.every(a=>a.actor==='owner'))
    console.log('PASS Signal Run brief, failed checkpoint, reviewed repair, rollback, manual correction and reopen')
  }finally{reopened.close()}
}
