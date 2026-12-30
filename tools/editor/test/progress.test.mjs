import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import ts from 'typescript'
import {SaveManager} from '@morvillestudios/maverick'
import {playerOptions} from '../player-options-template.mjs'

test('generated progress adapter migrates through three versions and rejects corrupt or invalid saves',async()=>{
  fs.mkdirSync('.artifacts',{recursive:true})
  const root=testFixtures.directory(path.resolve('.artifacts/progress-'))
  const file=path.join(root,'PlayerOptions.mjs')
  const source=playerOptions({projectId:'island',savePolicy:'manual',resolution:'high'})
  fs.writeFileSync(file,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText)
  const {progressFor,progressPolicy}=await import(pathToFileURL(file))
  const game={Scenes:{has:id=>id==='beach'}}
  const policy=progressPolicy(game)
  progressFor(game).items.push('key')
  assert.deepEqual(progressFor({}).items,[])
  const map=new Map()
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)}
  const current=new SaveManager('island',3,storage).slots({...policy,manual:3})
  for(const [version,data,score,items] of [
    [1,{scene:'beach'},0,[]],
    [2,{scene:'beach',score:12},12,[]],
    [3,{scene:'beach',score:14,items:['key']},14,['key']]
  ]){
    const id=String(version)
    const old=new SaveManager('island',version,storage).slots({manual:3,validate:()=>true})
    assert.ok(old.save(id,data).ok)
    const before=[...map]
    const loaded=current.load(id)
    assert.ok(loaded.ok,JSON.stringify(loaded))
    assert.deepEqual(loaded.value.data,{scene:'beach',score,items})
    assert.deepEqual([...map],before)
  }
  for(const invalid of [{scene:'missing'},{items:['../bad']},{score:-1}]){
    assert.equal(current.save('1',{scene:'beach',score:0,items:[],...invalid}).ok,false)
  }
  const first=map.keys().next().value
  map.set(first,'{broken')
  assert.equal(current.load('1').ok,false)
  assert.equal(map.get(first),'{broken')
  assert.ok(current.load('2').ok)
})
