import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectMesh} from '../mesh-clearance.mjs'

test('paused inspection reads one world mesh, reports signed mm and rejects mismatched data',()=>{
  const asset='glb-'+'a'.repeat(64)
  const geometry={asset,mesh:1,positions:new Float32Array([-4,1,2,3,0.5,-5])}
  let calls=0
  const view={readGeometry(id,index){
    assert.equal(id,'7actor')
    assert.equal(index,1)
    calls++
    return geometry
  }}
  const measure=floor=>inspectMesh(view,{id:'7actor',asset},1,{meshes:[{}, {name:'sole'}]},15,floor)
  assert.equal(measure(.5).mm,0)
  assert.equal(calls,1)
  assert.ok(Math.abs(measure(.5085).mm+8.5)<.001)
  assert.equal(measure(.25).mm,250)
  geometry.positions[1]=NaN
  assert.equal(measure(0).status,'unsupported')
  geometry.positions[1]=1
  geometry.mesh=2
  assert.equal(measure(0).status,'unsupported')
  assert.equal(inspectMesh({},null).status,'unsupported')
})
