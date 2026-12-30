'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')

// Match the scenario revision format. Bound memory for large media and reject
// links before descent. Only the selected project inputs belong in the digest.
function contentDigest(root,names){
  const hash=createHash('sha256'),buffer=Buffer.allocUnsafe(65536)
  function visit(relative){
    const file=path.join(root,relative)
    const stat=fs.lstatSync(file,{throwIfNoEntry:false})
    if(!stat)return
    if(stat.isSymbolicLink()||path.relative(file,fs.realpathSync(file)))throw Error('External or linked project input.')
    if(stat.isDirectory()){
      for(const name of fs.readdirSync(file).sort())visit(path.join(relative,name))
      return
    }
    if(!stat.isFile())throw Error('Expected a regular project input.')
    const digest=createHash('sha256'),fd=fs.openSync(file,'r')
    try{
      let count
      while((count=fs.readSync(fd,buffer,0,buffer.length,null)))digest.update(buffer.subarray(0,count))
    }finally{fs.closeSync(fd)}
    hash.update(relative.replaceAll('\\','/')).update('\0').update(digest.digest())
  }
  for(const name of names)visit(name)
  return hash.digest('hex')
}
module.exports={contentDigest}
