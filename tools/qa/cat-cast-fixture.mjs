// Private verification only. Use the consumer's installed dependencies,
// two approved deliveries and game-owned verification scripts unmodified.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

export function copyCatGame(source,root){
  assert.equal(JSON.parse(fs.readFileSync(path.join(source,'package.json'))).name,'cat-fighters')
  if(fs.existsSync(root))assert.deepEqual(fs.readdirSync(root),[])
  const filter=name=>{
    if(fs.lstatSync(name).isSymbolicLink())throw Error('Linked fixture path '+name)
    return !['.vite','.vite-temp'].includes(path.basename(name))
  }
  for(const name of ['.maverick-room','src','tools','public','package.json','package-lock.json',
    'maverick.project.json','index.html','vite.config.cjs','tsconfig.json','node_modules',
    'deliveries/v2/build','deliveries/lagoon-v3/build'])
    fs.cpSync(path.join(source,name),path.join(root,name),{recursive:true,filter,force:false,errorOnExist:true})
  fs.mkdirSync(path.join(root,'qa/views'),{recursive:true})
}
