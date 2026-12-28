import assert from 'node:assert/strict'
import test from 'node:test'
import * as engine from '@morvillestudios/maverick/production'
import * as cinematic from '@morvillestudios/maverick/cinematic'
import * as project from '../../qa/interaction-fixture.mjs'
import {inspectInteraction} from '../interaction-inspector.mjs'

test('moving surface, grip transfer at the cut, release and backward seek use project APIs',()=>{
  const sample=t=>inspectInteraction(engine,cinematic,project,t)
  const before=sample(0.5)
  assert.equal(before.support,'lift')
  const cut=sample(1)
  assert.equal(cut.support,'cart')
  assert.equal(cut.shot,'reverse')
  assert.deepEqual(cut.position,[0,1,0])
  assert.equal(cut.constraint.reference.revision,'take-1')
  assert.ok(Math.abs(cut.contact.seconds-1.45)<1e-6)
  assert.equal(sample(1.75).support,null)
  assert.throws(()=>sample(2),/one shot/)
  assert.deepEqual(sample(0.5),before)
  assert.throws(()=>inspectInteraction({},cinematic,project,1),/installed engine/)
})
