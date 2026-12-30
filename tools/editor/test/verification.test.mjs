import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mixed,suites} from '../../qa/verify.mjs'
import {browserSession} from '../../browser-session.mjs'

const read = path => readFileSync(new URL('../../../'+path,import.meta.url),'utf8')

test('release covers every verification command and CI runs only portable checks',()=>{
  const {scripts}=JSON.parse(read('package.json'))
  const commands=Object.keys(scripts).filter(name=>
    /^(lint|typecheck|test|test:pilots|test:studios|verify:.*)$/.test(name) &&
    !['verify:ci','verify:graphics','verify:release'].includes(name))
  assert.deepEqual(new Set([...suites.ci,...suites.graphics]),new Set(commands))
  for(const suite of Object.values(suites))assert.equal(new Set(suite).size,suite.length)
  assert.deepEqual(suites.ci.filter(name=>suites.graphics.includes(name)),mixed)
  assert.equal(scripts['verify:release'],'npm run verify:ci && npm run verify:graphics')
  const runs=[...read('.github/workflows/ci.yml').matchAll(/- run: (.+)/g)].map(m=>m[1])
  assert.deepEqual(runs,['npm ci --ignore-scripts','npm audit --audit-level=high','npm run verify:ci'])
})

test('portable checks reject browser launch before spawning a process',async()=>{
  const previous=process.env.MAVERICK_QA_PORTABLE
  try{
    process.env.MAVERICK_QA_PORTABLE='1'
    await assert.rejects(browserSession('invalid-browser'),/Portable verification/)
  }finally{
    if(previous===undefined)delete process.env.MAVERICK_QA_PORTABLE
    else process.env.MAVERICK_QA_PORTABLE=previous
  }
})
