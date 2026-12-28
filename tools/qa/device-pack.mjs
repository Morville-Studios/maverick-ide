import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'

// Synthetic test models only. No provider or production art approval.
export function devicePack(workspace,actors){
  const entries=actors.map((file,i)=>{
    const bytes=fs.readFileSync(file)
    return {id:'probe',file:path.basename(file),lod:i?'gameplay':'crowd',bytes:bytes.length,
      sha256:createHash('sha256').update(bytes).digest('hex'),rigProfile:'test',rigVersion:1,clips:[{name:'idle',duration:1},{name:'walk',duration:1}],
      triangles:1,resources:{accessorBytes:36,textureBytes:0,estimatedResidentBytes:36}}
  })
  const identity={projectId:'pilot',revision:'r1'}
  const pack=path.join(workspace,'manifest.json')
  fs.writeFileSync(pack,JSON.stringify({...identity,entries,format:'avatarium.glb-build',formatVersion:1,
    deviceProfile:{version:1,device:'fixture',firstLoad:'gameplay'},
    characters:[{...identity,version:1,character:'pilot',rigProfile:'test',rigVersion:1,coverage:[],
      variants:[{member:'probe',tiers:[{lod:'gameplay',from:0},{lod:'crowd',from:5}],layers:[]}]}]}))
  return {entries,pack}
}
