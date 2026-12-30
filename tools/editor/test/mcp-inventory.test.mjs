import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {inventory} from '../../mcp-inventory.mjs'
test('published tool and skill inventory matches every live schema and workflow',()=>{
  assert.deepEqual(inventory(),JSON.parse(fs.readFileSync('docs/mcp-inventory.json')))
})

import {skillSession} from '../../skill-session.mjs'
test('workflow evidence excludes discovery, old calls, failed assertions and ungranted tools',()=>{
  const receipts=[]
  const session=skillSession('0.18.0',item=>receipts.push(item))
  const skill='maverick_ide.skill.scenario-replay'
  assert.throws(()=>session.start(skill,new Map()),/grant/)
  assert.deepEqual(receipts,[])
  const available=new Set(inventory().tools.map(tool=>tool.name))
  const run=session.start(skill,available)
  assert.throws(()=>session.start(skill,available),/Finish/)
  session.observe('stale',run.steps[0],{})
  session.observe(run.runId,run.steps[1],{})
  assert.throws(()=>session.finish(run.runId,true),/steps/)
  for(const step of run.steps)session.observe(run.runId,step,{result:{passed:false}})
  assert.throws(()=>session.finish(run.runId,true),/steps/)
  session.close()
  session.close()
  assert.equal(receipts.length,1)
  assert.equal(receipts[0].success,false)
  assert.equal(receipts[0].completedSteps,2)
  assert.equal(receipts[0].id,skill)
  assert.ok(!JSON.stringify(receipts).includes(run.runId))
})
