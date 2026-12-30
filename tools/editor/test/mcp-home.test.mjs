import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {withClientHome} from '../../qa/mcp-home.mjs'
import {closeResources} from '../../qa/browser-session.mjs'
import {temporaryScope} from '../../qa/temporary.mjs'

test('client checks dispose only their own home on success and failed setup',async()=>{
  const scope=temporaryScope()
  fs.mkdirSync('.artifacts',{recursive:true})
  try{
    const base=scope.directory(path.resolve('.artifacts/mcp-'))
    const root=path.join(base,'game')
    fs.mkdirSync(root)
    await assert.rejects(withClientHome(base,'codex',()=>assert.fail()),/disposable/)
    for(const client of ['codex','claude']){
      for(const fail of [false,true]){
        let owned
        const check=withClientHome(root,client,async(game,home)=>{
          assert.equal(game,fs.realpathSync(root))
          owned=home
          fs.writeFileSync(path.join(home,'receipt'),'test')
          await Promise.resolve()
          if(fail)throw Error('failed setup')
          assert.ok(fs.existsSync(home))
        })
        if(fail)await assert.rejects(check,/failed setup/)
        else await check
        assert.ok(owned&&!fs.existsSync(owned))
        assert.deepEqual(fs.readdirSync(base),['game'])
      }
    }
  }finally{scope.dispose()}
})

test('a transient client directory lock retries and cleanup keeps the original failure', {timeout:5000},async t=>{
  const scope=temporaryScope()
  fs.mkdirSync('.artifacts',{recursive:true})
  try{
    const base=scope.directory(path.resolve('.artifacts/mcp-'))
    const root=path.join(base,'game')
    fs.mkdirSync(root)
    const failure=Error('client failed')
    let owned
    const remove=t.mock.method(fs,'rmSync',file=>{
      assert.equal(file,owned)
      throw Object.assign(Error('busy'),{code:'EBUSY'})
    },{times:1})
    await assert.rejects(withClientHome(root,'codex',async(_,home)=>{
      owned=home
      throw failure
    }),error=>error===failure)
    assert.equal(remove.mock.callCount(),1)
    assert.equal(fs.existsSync(owned),false)
  }finally{scope.dispose()}
})

test('failed client shutdown still releases the hub',async()=>{
  const failure=Error('client shutdown failed')
  let released=false
  await assert.rejects(closeResources(
    {async close(){throw failure}},
    {async close(){released=true}}
  ),error=>error instanceof AggregateError&&error.errors[0]===failure)
  assert.ok(released)
})
