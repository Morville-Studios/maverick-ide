// Run only in the IDE's optional, pinned Windows build environment.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {packager} from '@electron/packager'
import {extractFile,listPackage} from '@electron/asar'

const [stage,cache] = process.argv.slice(2)
const source = path.join(stage,'app')
const read = file => JSON.parse(fs.readFileSync(file))
const hash = data => createHash('sha256').update(data).digest('hex')
const {name,version} = read(path.join(source,'package.json'))
const pins = read(new URL('./package.json',import.meta.url)).devDependencies
for(const [id,expected] of Object.entries(pins)){
  if(read(new URL('./node_modules/'+id+'/package.json',import.meta.url)).version!==expected)
    throw Error('Install the approved desktop tool lockfile first.')
}
const zip = 'electron-v'+pins.electron+'-win32-x64.zip'
const expected = read(new URL('./node_modules/electron/checksums.json',import.meta.url))[zip]
const file = path.join(cache,zip)
if(!fs.existsSync(file) || hash(fs.readFileSync(file))!==expected)
  throw Error('Supply the verified '+zip+' in the IDE runtime cache. No browser fallback.')
const [built] = await packager({dir:source,out:path.join(stage,'bundle'),name,
  platform:'win32',arch:'x64',electronVersion:pins.electron,electronZipDir:cache,
  asar:true,prune:false,appVersion:version,quiet:true})
const archive = path.join(built,'resources','app.asar')
const web = read(path.join(source,'inventory.json'))
const paths = listPackage(archive).map(p=>p.replaceAll('\\','/'))
for(const asset of web){
  const relative='web/'+asset.path
  if(!paths.includes('/'+relative) || hash(extractFile(archive,path.normalize(relative)))!==asset.sha256)
    throw Error('Bundled file mismatch '+asset.path)
}
for(const item of ['main.cjs','inventory.json']){
  if(!extractFile(archive,item).equals(fs.readFileSync(path.join(source,item))))throw Error('Changed '+item)
}
for(const item of [name+'.exe','LICENSE','LICENSES.chromium.html']){
  if(!fs.statSync(path.join(built,item)).isFile())throw Error('Missing runtime component '+item)
}
fs.writeFileSync(path.join(stage,'result.json'),JSON.stringify({built,runtime:{
  name:'electron',version:pins.electron,archive:zip,sha256:expected,
  packager:pins['@electron/packager'],verifiedWebFiles:web.length,
  storage:'%APPDATA%/MaverickGames/'+name,origin:'game://'+name
}}))
