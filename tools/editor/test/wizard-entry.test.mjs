import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import test from 'node:test'

test('a launch without a game opens only the project wizard', {timeout:30000}, async t=>{
  const child=spawn(process.execPath,['server.mjs','--no-open'],{
    stdio:['ignore','pipe','inherit'],windowsHide:true
  })
  t.after(()=>child.kill())
  const lines=createInterface({input:child.stdout})
  for await(const line of lines){
    if(!line.startsWith('Maverick IDE '))continue
    const url=new URL(line.slice('Maverick IDE '.length))
    assert.equal(url.pathname,'/new-project.html')
    for(const route of ['/','/index.html','/new-project.html']){
      const response=await fetch(new URL(route,url))
      assert.equal(response.url,url.href)
      assert.equal(response.status,200)
      assert.match(await response.text(),/<header hidden>/)
    }
    return
  }
  assert.fail('The wizard did not start')
})
