import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url))

export function bundleDesktop({plan,projectId,version,title,author,snapshot,web,destination}){
  if(process.platform!==plan.platform||process.arch!==plan.arch)throw Error('Incompatible build host.')
  if(fs.existsSync(destination))throw Error('Choose a fresh delivery directory.')
  if(!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version))throw Error('Expected a numeric desktop version.')
  if(typeof author!=='string'||!author.trim()||author.length>96)throw Error('Provide a desktop publisher.')
  if(typeof title!=='string'||!title.trim()||title.length>96)throw Error('Invalid desktop title.')
  const stage=fs.mkdtempSync(path.join(path.dirname(destination),'.ide-desktop-'))
  try{
    const source=path.join(stage,'app')
    const folder=path.join(source,'web')
    fs.mkdirSync(folder,{recursive:true})
    const known=new Set()
    for(const [relative,bytes] of snapshot){
      const key=relative.toLowerCase()
      if(known.has(key)||relative.split('/').some(part=>!part||/[\\:*?"<>|]|[. ]$/.test(part)||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)))
        throw Error('Unsafe or duplicate desktop asset '+relative)
      known.add(key)
      const file=path.join(folder,relative)
      fs.mkdirSync(path.dirname(file),{recursive:true})
      fs.writeFileSync(file,bytes,{flag:'wx'})
    }
    fs.copyFileSync(path.join(here,'main.cjs'),path.join(source,'main.cjs'))
    fs.writeFileSync(path.join(source,'inventory.json'),JSON.stringify(web))
    fs.writeFileSync(path.join(source,'package.json'),JSON.stringify({name:projectId,version,title,author,main:'main.cjs',private:true}))
    const cache=path.resolve(here,'../../.artifacts/cf07-electron-cache')
    try{execFileSync(process.execPath,[path.join(here,'pack.mjs'),stage,cache],
      {cwd:here,timeout:180000,windowsHide:true,stdio:['ignore','pipe','pipe']})}catch(error){
      const lines=error.stderr?.toString().split('\n')??[]
      const reason=lines.find(line=>/Error[: ]/.test(line))??error.code??lines.find(line=>line.trim())
      throw Error('Desktop packager failed. '+String(reason||'Verify installed tools and cache.').slice(0,300))
    }
    const {built,runtime}=JSON.parse(fs.readFileSync(path.join(stage,'result.json')))
    if(path.dirname(built)!==path.join(stage,'bundle'))throw Error('Unexpected packager destination')
    fs.mkdirSync(destination)
    const content=path.join(destination,'content')
    fs.renameSync(built,content)
    runtime.storage=plan.data+'/MaverickGames/'+projectId
    return runtime
  }finally{
    fs.rmSync(stage,{force:true,recursive:true})
  }
}
