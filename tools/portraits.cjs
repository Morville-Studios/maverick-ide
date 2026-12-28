'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {createRequire}=require('node:module')
const hash=data=>createHash('sha256').update(data).digest('hex')
async function portraitRequest(root,input,streaming=false){
  const file=path.join(root,'tools',streaming?'room-streams.json':'room-portraits.json')
  if(!fs.existsSync(file)){
    if(input.action==='read')return {supported:false}
    throw Error('Room bindings require an updated game entry.')
  }
  if(path.relative(file,fs.realpathSync(file))||!fs.lstatSync(file).isFile())throw Error('Expected a local Room binding file.')
  const maps=path.join(root,'public/portrait-maps')
  for(const dir of [path.dirname(maps),maps])if(fs.lstatSync(dir,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Linked map directory.')
  if(!streaming&&input.action==='map'){
    const data=Buffer.from(input.base64,'base64')
    if(data.length<33||data.length>8*1024*1024||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
      data.readUInt32BE(16)>4096||data.readUInt32BE(20)>4096)throw Error('Use a PNG up to 8 MiB and 4096 pixels per edge.')
    let offset=8,hasImage=false,ended=false
    while(offset+12<=data.length){
      const size=data.readUInt32BE(offset)
      const type=data.toString('ascii',offset+4,offset+8)
      const end=offset+8+size
      if(end+4>data.length||data.readUInt32BE(end)!==require('node:zlib').crc32(data.subarray(offset+4,end)))
        throw Error('Corrupt portrait PNG chunk.')
      if(type==='IDAT')hasImage=true
      offset=end+4
      if(type==='IEND'){ended=true;break}
    }
    if(!ended||!hasImage||offset!==data.length)throw Error('Incomplete portrait PNG.')
    const id=hash(data)
    fs.mkdirSync(maps,{recursive:true})
    const png=path.join(maps,id+'.png')
    if(!fs.existsSync(png))fs.writeFileSync(png,data,{flag:'wx'})
    if(!fs.lstatSync(png).isFile()||hash(fs.readFileSync(png))!==id)throw Error('Corrupt map file.')
    return {id}
  }
  const bytes=fs.readFileSync(file)
  const revision=hash(bytes)
  if(input.action==='read')return {supported:true,revision,document:JSON.parse(bytes)}
  if(input.action!=='save'||revision!==input.revision)throw Error('Room bindings changed. Reopen for review.')
  const roomFile=path.join(root,'public/room.json')
  if(!fs.existsSync(roomFile)||path.relative(roomFile,fs.realpathSync(roomFile)))throw Error('Save the Room before its bindings.')
  const roomBytes=fs.readFileSync(roomFile)
  if(input.roomRevision!==hash(roomBytes))throw Error('Room changed. Reopen for review.')
  const room=JSON.parse(roomBytes)
  const {pathToFileURL}=require('node:url')
  const resolve=createRequire(path.join(root,'package.json')).resolve
  const production=resolve('@morvillestudios/maverick/production')
  if(streaming){
    await validateStreams(root,input.document,room,await import(pathToFileURL(production)))
    return saveBindings(file,revision,roomFile,input.roomRevision,input.document)
  }
  const {resolvePortrait3D}=await import(pathToFileURL(production))
  const {Texture}=await import(pathToFileURL(createRequire(production).resolve('three')))
  const textures=Object.create(null)
  const {document}=input
  if(document?.version!==1||!document.actors||Array.isArray(document.actors)||typeof document.actors!=='object')
    throw Error('Invalid portrait document.')
  for(const [id,binding] of Object.entries(document.actors)){
    if(!room.actors.some(actor=>actor.id===id&&actor.asset===binding.asset))throw Error('Portrait actor changed: '+id)
    for(const key of binding.maps??[]){
      if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid texture ID.')
      const png=path.join(maps,key+'.png')
      if(!fs.lstatSync(png).isFile()||hash(fs.readFileSync(png))!==key)throw Error('Missing or changed texture.')
      textures[key]=new Texture()
    }
    resolvePortrait3D(binding.portrait,textures)
  }
  return saveBindings(file,revision,roomFile,input.roomRevision,document)
}
async function validateStreams(root,document,room,engine){
  if(document?.version!==1||!document.actors||Array.isArray(document.actors)||typeof document.actors!=='object')
    throw Error('Invalid character stream bindings.')
  for(const [id,binding] of Object.entries(document.actors)){
    const actor=room.actors.find(a=>a.id===id&&a.asset===binding.asset)
    if(!actor)throw Error('Stream actor changed.')
    const {build,member,project,revision,demand}=binding
    if(!demand||Object.keys(demand).some(key=>!['preference','device','visible','triangles','transferBytes','residentBytes'].includes(key))||
      !['auto','balanced','quality','performance'].includes(demand.preference)||demand.device!==undefined&&typeof demand.device!=='string')
      throw Error('Invalid device settings.')
    const pack=engine.deviceCharacter3D(build,project,revision,member)
    if(new Set(pack.costs.map(entry=>entry.file)).size!==pack.costs.length)throw Error('Use unique character filenames.')
    if(!engine.chooseCharacter3D(pack,demand).entry)throw Error('No compatible tier within budget.')
    for(const entry of pack.costs){
      const file=require(path.join(root,'tools','room-files.cjs')).model(root,entry.sha256)
      if(path.relative(file,fs.realpathSync(file))||!fs.lstatSync(file).isFile()||fs.statSync(file).size!==entry.bytes||
        hash(fs.readFileSync(file))!==entry.sha256)throw Error('Character model changed.')
      for(const key of ['idle','walk','run','jump'])if(actor[key]&&!entry.clips.some(c=>c.name===actor[key]))throw Error('Missing stream clip '+actor[key])
    }
  }
}
function saveBindings(file,revision,roomFile,roomRevision,document){
  const raw=JSON.stringify(document,null,2)+'\n'
  if(Buffer.byteLength(raw)>1024*1024)throw Error('Room bindings exceed 1 MiB.')
  const tmp=file+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,raw,{flag:'wx',flush:true})
  try{
    if(hash(fs.readFileSync(file))!==revision||hash(fs.readFileSync(roomFile))!==roomRevision)throw Error('Room or binding revision changed.')
    fs.renameSync(tmp,file)
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
  return {supported:true,revision:hash(raw),document}
}
module.exports={portraitRequest}
