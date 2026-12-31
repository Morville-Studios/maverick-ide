import fs from 'node:fs'
import path from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {renderWizardProject} from './editor/project-wizard-files.mjs'

const engine='@morvillestudios/maverick'
const entry='node_modules/'+engine
const json=data=>JSON.stringify(data,null,2)+'\n'
const current=JSON.parse(fs.readFileSync(new URL('../package-lock.json',import.meta.url))).packages[entry]
const template=JSON.parse(fs.readFileSync(new URL('./editor/new-project-template.json',import.meta.url)))
const compatibility=({dependencies,optionalDependencies,peerDependencies,bin,engines})=>
  ({dependencies,optionalDependencies,peerDependencies,bin,engines})

// Only migrate the published versions whose transitive dependency graph is unchanged.
// Keep authored tools intact. Report differences against the current default wizard.
export function planMigration(project,source){
  const changes=new Map(),tools=[]
  const read=key=>fs.readFileSync(path.join(project.root,key),'utf8')
  const pkg=JSON.parse(read('package.json'))
  const kind=pkg.devDependencies?.[engine]?'devDependencies':'dependencies'
  const plan={changes,tools,from:project.pin,to:current.version}
  const defaults=renderWizardProject(template,{projectId:/^[a-z][a-z0-9-]*$/.test(project.id)?project.id:'example',
    projectName:'example',width:640,height:360,template:source.files.some(f=>f.key==='public/room.json')?'room':'starter'})
  const paths=new Set(source.files.map(f=>f.key))
  for(const {path:key,bytes} of defaults.files){
    if(!/^tools\/.*\.(?:js|cjs|mjs)$|^vite\.config\.cjs$|^src\/(?:game\/(?:MyGame|PlayerOptions)|main)\.ts$/.test(key))continue
    const expected=Buffer.from(bytes).toString().replaceAll('\r\n','\n')
    const present=paths.has(key)?read(key).replaceAll('\r\n','\n'):null
    if(present===expected)continue
    const lines=present?.split('\n')??[],next=expected.split('\n')
    const first=next.findIndex((line,i)=>line!==lines[i])
    const i=first<0?next.length:first
    tools.push({key,line:i+1,before:lines[i]?.slice(0,160)??'(absent)',after:next[i]?.slice(0,160)??'(absent)'})
  }
  if(project.pin===current.version)return {...plan,reason:'Already on the IDE target.'}
  if(!['1.0.0','1.1.0','1.2.1','1.3.0'].includes(project.pin)||current.version!=='1.3.1'||project.locked!==project.pin)
    return {...plan,reason:'Automatic migration requires a matched 1.0.0, 1.1.0, 1.2.1 or 1.3.0 package and npm lockfile.'}
  const lock=JSON.parse(read('package-lock.json'))
  const previous=lock.packages[entry]
  if(lock.lockfileVersion!==3||lock.packages['']?.[kind]?.[engine]!==project.pin||
    previous.link||!isDeepStrictEqual(compatibility(previous),compatibility(['1.2.1','1.3.0'].includes(project.pin)?current:{...current,bin:{'maverick-deliver':current.bin['maverick-deliver']}}))||
    (pkg.dependencies?.[engine]&&pkg.devDependencies?.[engine]))
    return {...plan,reason:'Dependency graph differs. Review with npm in a separate project copy.'}
  pkg[kind][engine]=current.version
  lock.packages[''][kind][engine]=current.version
  lock.packages[entry]={...current,...(previous.dev?{dev:true}:{})}
  changes.set('package.json',json(pkg))
  changes.set('package-lock.json',json(lock))
  return {...plan,kind,integrity:current.integrity,resolved:current.resolved}
}
