// Run only in the IDE's optional, pinned native build environment.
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
const {platform,arch}=process
const mac=platform==='darwin'
const zip = 'electron-v'+pins.electron+'-'+platform+'-'+arch+'.zip'
const expected = read(new URL('./node_modules/electron/checksums.json',import.meta.url))[zip]
const file = path.join(cache,zip)
if(!fs.existsSync(file) || hash(fs.readFileSync(file))!==expected)
  throw Error('Supply the verified '+zip+' in the IDE runtime cache. No browser fallback.')
const [built] = await packager({dir:source,out:path.join(stage,'bundle'),name,
  platform,arch,electronVersion:pins.electron,electronZipDir:cache,
  asar:true,prune:false,appVersion:version,quiet:true})
const app=mac?path.join(built,name+'.app'):built
const archive = path.join(app,mac?'Contents/Resources':'resources','app.asar')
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
const executable=mac?name+'.app/Contents/MacOS/'+name:name+(platform==='win32'?'.exe':'')
for(const item of [executable,...(mac?[]:['LICENSE','LICENSES.chromium.html'])]){
  if(!fs.statSync(path.join(built,item)).isFile())throw Error('Missing runtime component '+item)
}
fs.writeFileSync(path.join(stage,'result.json'),JSON.stringify({built,runtime:{
  name:'electron',version:pins.electron,archive:zip,sha256:expected,
  packager:pins['@electron/packager'],verifiedWebFiles:web.length,
  platform,arch,executable,origin:'game://'+name
}}))
