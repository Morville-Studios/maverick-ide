'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')

async function roomRequest(root,input,options={}){
  const runtime=path.join(root,'tools','room-files.cjs')
  if(!fs.existsSync(runtime)){
    const legacy=path.join(root,'tools','editor','room-files.cjs')
    if(fs.existsSync(legacy))return require(legacy).roomRequest(root,input)
    throw Error('This project has no Room runtime. Use a Room-capable starter.')
  }
  const {checkRoom,roomPath,model,digest}=require(runtime)
  const {starterRoom,inspectGLB}=await import('@morvillestudios/maverick/production')
  const file=roomPath(root)
  if(input.kind==='model'){
    const bytes=Buffer.from(input.base64,'base64')
    if(bytes.length<28||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||
      bytes.readUInt32LE(8)!==bytes.length||digest(bytes)!==input.hash)throw Error('Invalid model')
    inspectGLB(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
    const target=model(root,input.hash)
    fs.mkdirSync(path.dirname(target),{recursive:true})
    if(!fs.existsSync(target))fs.writeFileSync(target,bytes,{flag:'wx'})
    if(digest(fs.readFileSync(target))!==input.hash)throw Error('Corrupt local model')
    return {hash:input.hash}
  }
  const source=fs.existsSync(file)?fs.readFileSync(file):null
  const revision=source?digest(source):null
  if(input.kind==='open')return {revision,room:source?JSON.parse(source):starterRoom()}
  if(input.kind!=='save'&&input.kind!=='check')throw Error('Unknown room operation')
  if(input.kind==='save'&&revision!==input.revision)throw Error('Room changed. Reopen before saving.')
  const room=input.kind==='save'?input.room:JSON.parse(source)
  await checkRoom(root,room)
  if(input.kind==='check')return {revision}
  const data=options.restore??JSON.stringify(room,null,2)+'\n'
  if(options.restore&&JSON.stringify(JSON.parse(data))!==JSON.stringify(room))throw Error('Invalid Room inverse.')
  if(options.preview)return {revision,digest:digest(data)}
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,data,{flag:'wx'})
  try{
    await options.beforeWrite?.()
    const target=roomPath(root)
    if(target!==file||(fs.existsSync(file)?digest(fs.readFileSync(file)):null)!==revision)throw Error('Room changed during validation.')
    fs.renameSync(tmp,file)
  }finally{fs.rmSync(tmp,{force:true})}
  return {revision:digest(data)}
}

module.exports={roomRequest}
