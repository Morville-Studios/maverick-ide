import {stopChild} from '../../browser-session.mjs'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import test from 'node:test'

test('a launch without a game opens the project hub and exposes the standalone wizard', {timeout:30000}, async t=>{
  const child=spawn(process.execPath,['server.mjs','--no-open'],{
    stdio:['ignore','pipe','inherit'],windowsHide:true
  })
  t.after(()=>stopChild(child))
  const lines=createInterface({input:child.stdout})
  for await(const line of lines){
    if(!line.startsWith('Maverick IDE '))continue
    const url=new URL(line.slice('Maverick IDE '.length))
    assert.equal(url.pathname,'/projects.html')
    for(const route of ['/','/index.html','/projects.html']){
      const response=await fetch(new URL(route,url))
      assert.equal(response.url,url.href)
      assert.equal(response.status,200)
      assert.match(await response.text(),/href=".\/new-project.html"/)
    }
    const wizard=await fetch(new URL('/new-project.html',url))
    assert.equal(wizard.status,200)
    assert.match(await wizard.text(),/<header hidden>/)
    return
  }
  assert.fail('The wizard did not start')
})
