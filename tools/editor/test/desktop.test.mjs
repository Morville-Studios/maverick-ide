import {debianControl} from '../../desktop-electron/debian.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {desktopPlan,deliveryTargets} from '../../desktop-electron/targets.mjs'
import {inventory} from '../../delivery.mjs'
import {temporaryScope} from '../../qa/temporary.mjs'

test('hub offers every checked export target and requires matching bundled hosts',()=>{
  const page=fs.readFileSync('tools/editor/projects.html','utf8')
  for(const target of deliveryTargets)assert.ok(page.includes('value="'+target+'"'))
  const game={maverick:{publisher:'Fixture',desktopRuntime:'bundled'}}
  for(const [os,host,arch] of [['windows','win32','x64'],['linux','linux','x64'],['macos','darwin','arm64']]){
    const target=os+'-bundled'
    assert.equal(desktopPlan(target,game,null,host,arch).os,os)
    assert.throws(()=>desktopPlan(target,game,null,'unknown',arch),/fallback/)
    assert.throws(()=>desktopPlan(target,game,null,host,'ia32'),/fallback/)
    assert.throws(()=>desktopPlan(target,game,{},host,arch),/Steam/)
    assert.throws(()=>desktopPlan(target,{},null,host,arch),/publisher/)
  }
  assert.equal(desktopPlan('linux-deb',game,null,'linux','x64').debian,true)
  assert.match(debianControl('demo-1','0.1.2'),/^Package: maverick-demo-1\n/)
  assert.throws(()=>debianControl('demo\nVersion: 2','0.1.2'),/Debian/)
  assert.equal(desktopPlan('windows-bundled',{},null,'win32','x64','QA').author,'QA')
  const fallback=desktopPlan('windows-bundled',{author:'QA'},null,'win32','x64')
  assert.equal(fallback.author,'QA')
  assert.equal(fallback.title,undefined)
  assert.equal(desktopPlan('windows',{},null),null)
  assert.equal(desktopPlan('web',game,null),null)
  assert.throws(()=>desktopPlan('windows',game,null,'linux','x64'),/fallback/)
  assert.throws(()=>desktopPlan('linux',{maverick:{desktopRuntime:'typo'}},null),/Unknown/)
})

test('desktop CSP permits the exact starter loading timer without opening arbitrary inline scripts',()=>{
  const html=JSON.parse(fs.readFileSync('tools/editor/new-project-template.json')).files.find(f=>f.path==='index.html').text
  const script=html.split('<script>')[1].split('</script>')[0].replaceAll('\r\n','\n')
  const hash=createHash('sha256').update(script).digest('base64')
  const shell=fs.readFileSync('tools/desktop-electron/main.cjs','utf8')
  assert.ok(shell.includes("script-src 'self' 'sha256-"+hash+"';"))
})

test('reject links in web builds and escaping links in app packages',()=>{
  const scope=temporaryScope()
  try{
    const base=scope.directory(path.resolve('.desktop-qa-'))
    const app=path.join(base,'app')
    fs.mkdirSync(app)
    fs.mkdirSync(path.join(base,'outside'))
    fs.symlinkSync('../outside',path.join(app,'link'),process.platform==='win32'?'junction':'dir')
    assert.throws(()=>inventory(app),/link/)
    assert.throws(()=>inventory(app,true),/link/)
  }finally{scope.dispose()}
})
