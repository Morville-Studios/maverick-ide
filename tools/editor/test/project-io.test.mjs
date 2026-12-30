import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {base64, openManagedProject, readProjectFile, sha256} from '../managed-project.mjs'

test('checked writes preserve binary views, chunk boundaries and UTF-8 bytes',async()=>{
  const data=Uint8Array.from({length:131077},(_,i)=>i%256)
  for(const bytes of [data.buffer,data.subarray(3,131076),data.subarray(0,0),new TextEncoder().encode('雪 🎮')]){
    const expected=Buffer.from(bytes)
    assert.equal(base64(bytes),expected.toString('base64'))
    assert.equal(await sha256(bytes),createHash('sha256').update(expected).digest('hex'))
  }
})

test('optional reads preserve the file error and required reads retain its cause',async()=>{
  for(const name of ['NotFoundError','NotAllowedError']){
    const error=new DOMException('Read failed',name)
    const file={async getFileHandle(){return {async getFile(){throw error}}}}
    const root={async getDirectoryHandle(part){assert.equal(part,'src');return file}}
    await assert.rejects(readProjectFile(root,'src/main.ts'),e=>e===error)
    await assert.rejects(openManagedProject(file),e=>e.cause===error&&e.message.includes('maverick.project.json'))
  }
})
