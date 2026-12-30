import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'

const excluded=new Set(['node_modules','dist','.git','.artifacts'])
const generated=new Set(['vite.config.cjs','src/main.ts','src/game/MyGame.ts',
  'src/game/PlayerOptions.ts','src/game/Startup.ts','tools/room-entry.js','src/generated/registerProject.ts'])
const indexName='maverick.project.json'
const marker='.maverick-copy-in-progress'
const describe=file=>fs.lstatSync(file)
function walk(root){
  const entries=[]
  function visit(dir,relative){
    for(const name of fs.readdirSync(dir).sort()){
      if(!relative&&excluded.has(name))continue
      if([marker,'.maverick-init-in-progress.json','.maverick-transaction'].includes(name))
        throw Error('Recover the incomplete operation before copying.')
      const file=path.join(dir,name)
      const stat=describe(file)
      const key=relative?relative+'/'+name:name
      if(stat.isSymbolicLink()||(!stat.isFile()&&!stat.isDirectory()))
        throw Error('External links and special files cannot be copied: '+key)
      if(stat.isDirectory()){
        entries.push({key,directory:true})
        visit(file,key)
      }else{
        const digest=createHash('sha256').update(fs.readFileSync(file)).digest('hex')
        entries.push({key,digest,size:stat.size})
      }
    }
  }
  visit(root,'')
  return entries
}

export function snapshot(root){
  const files=walk(root)
  const revision=createHash('sha256').update(JSON.stringify(files)).digest('hex')
  return {files,revision,bytes:files.reduce((n,f)=>n+(f.size??0),0)}
}
function rewrite(data,key,id,next){
  if(key===indexName){
    const index=JSON.parse(data)
    if(index.projectId!==id)throw Error('Project identity changed.')
    index.projectId=next
    return JSON.stringify(index,null,2)+'\n'
  }
  if(!generated.has(key))return data
  return data.toString().replace(/(\b(?:storageKey|gameId|compatibility)\s*:\s*|\bconst (?:storageKey|compatibility)\s*=\s*|\bnew\s+SaveManager\(\s*)(['"])([^'"\r\n]+)\2/g,
    (match,prefix,quote,value)=>{
      if(prefix.includes('compatibility') &&
         (!['vite.config.cjs','src/game/Startup.ts'].includes(key)||value!==id+'-progress-v3'))return match
      if(prefix.includes('compatibility'))return prefix+quote+next+'-progress-v3'+quote
      if(value!==id&&!(value===id+'-room'&&key==='tools/room-entry.js'))return match
      return prefix+quote+next+value.slice(id.length)+quote
    })
}

// A failed copy stays quarantined by its marker. Never remove a user directory.
export function copyProject(project,destination,source,next,changes=new Map()){
  if(fs.readdirSync(destination).length)throw Error('Destination must be empty.')
  if(next!==undefined){
    if(typeof next!=='string'||!/^[a-z][a-z0-9-]*$/.test(next)||next===project.id)
      throw Error('Choose a distinct lowercase project ID.')
    const pkg=JSON.parse(fs.readFileSync(path.join(project.root,'package.json')))
    for(const group of [pkg.dependencies,pkg.devDependencies,pkg.optionalDependencies]){
      if(Object.values(group??{}).some(v=>/^(file:|link:|workspace:|\.|\/|[A-Za-z]:)/i.test(v)))
        throw Error('Resolve external package references before Save As.')
    }
    const index=JSON.parse(fs.readFileSync(path.join(project.root,indexName)))
    for(const resource of index.resources??[]){
      for(const field of ['asset','data','script']){
        const value=resource[field]
        if(typeof value==='string'&&(/^[a-z]+:|^[\\/]/i.test(value)||value.split(/[\\/]/).includes('..')))
          throw Error('Resolve external resource references before Save As.')
      }
    }
  }
  const pending=path.join(destination,marker)
  fs.writeFileSync(pending,source.revision,{flag:'wx'})
  for(const {key,directory,digest} of source.files){
    const file=path.join(project.root,key)
    const target=path.join(destination,key)
    if(path.relative(path.dirname(target),fs.realpathSync(path.dirname(target)))||
      path.relative(file,fs.realpathSync(file)))throw Error('Project path changed during copy.')
    if(directory){fs.mkdirSync(target);continue}
    const data=fs.readFileSync(file)
    if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('File changed during copy: '+key)
    const output=changes.get(key)??(next===undefined?data:rewrite(data,key,project.id,next))
    fs.writeFileSync(target,output,{flag:'wx',mode:describe(file).mode})
    if(!fs.readFileSync(target).equals(Buffer.from(output)))throw Error('Copy verification failed: '+key)
  }
  if(snapshot(project.root).revision!==source.revision)throw Error('Source changed during copy.')
  fs.unlinkSync(pending)
}

export function moveProject(root,action,name,confirmation){
  const parent=path.dirname(root)
  if(action==='trash'){
    if(confirmation!=='DELETE '+root)throw Error('Type DELETE followed by the exact canonical game folder.')
    name='.maverick-trash-'+randomUUID()
  }else if(typeof name!=='string'||!name.trim()||/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name)||name.startsWith('.')){
    throw Error('Choose a single new folder name.')
  }
  const to=path.join(parent,name)
  if(fs.existsSync(to))throw Error('Destination already exists.')
  fs.renameSync(root,to)
  return to
}
