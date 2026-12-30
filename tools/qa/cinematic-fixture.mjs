import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {preview} from 'vite'
import {browserSession,closeResources} from './browser-session.mjs'
import {playerSession} from './player-session.mjs'
import {editorBrowser} from './editor-browser.mjs'

// Labeled handoff fixture only. No live Cinemo service or third-party media.
export async function cinematicFixture(base){
  const browser=await browserSession(editorBrowser)
  let data
  try{
    const {evaluate}=playerSession(browser)
    data=await evaluate(`(async()=>{
      const canvas=document.createElement('canvas')
      canvas.width=160
      canvas.height=90
      const context=canvas.getContext('2d')
      const stream=canvas.captureStream(12)
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
      const chunks=[]
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      const done=new Promise(resolve=>recorder.onstop=resolve)
      // Under concurrent browser load the encoder may still be starting
      // after the first pass. Keep drawing until timed slices arrive.
      recorder.start(200)
      for(let i=0;i<16||chunks.length<3;i++){
        if(i===120){
          recorder.stop()
          stream.getTracks().forEach(track=>track.stop())
          throw Error('No timed WebM output from the QA canvas encoder.')
        }
        context.fillStyle='#15233e'
        context.fillRect(0,0,160,90)
        context.fillStyle='#8df3c5'
        context.fillRect(12+(i%16)*8,35,20,20)
        await new Promise(resolve=>setTimeout(resolve,90))
      }
      recorder.stop()
      await done
      stream.getTracks().forEach(track=>track.stop())
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))
    })()`)
  }finally{await browser.close()}
  const entry=(file,bytes)=>{
    fs.writeFileSync(path.join(base,file),bytes,{flag:'wx'})
    return {file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
  }
  const artifact={schemaVersion:1,kind:'cinematic',ownerProduct:'Cinemo',artifactId:'opening',sourceProject:'synthetic',
    revision:'test-1',approval:{status:'approved',evidence:'fixture-only'},license:'Original synthetic QA sample',
    createdAt:new Date().toISOString(),engine:'1.2.1',files:{video:entry('sample.webm',Buffer.from(data)),
      captions:entry('sample.vtt',Buffer.from('WEBVTT\n\n00:00.000 --> 00:01.000\nThe relay begins.\n'))}}
  const file=path.join(base,'sample.json')
  fs.writeFileSync(file,JSON.stringify(artifact),{flag:'wx'})
  return file
}

export async function checkCinematic(root){
  const site=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await browserSession(editorBrowser)
    const {send,evaluate}=playerSession(browser)
    await send('Page.navigate',{url:'http://127.0.0.1:'+site.httpServer.address().port+'/'})
    for(let i=0;i<100&&!await evaluate("location.protocol==='http:'&&document.readyState==='complete'");i++)await wait(100)
    const result=await evaluate(`(async()=>{
      const url=new URL('cinematics/intro/cue.json',location.href)
      const cue=await (await fetch(url)).json()
      const video=document.createElement('video')
      video.muted=true
      video.src=new URL(cue.files.video,url)
      const track=document.createElement('track')
      track.kind='captions'
      track.src=new URL(cue.files.captions,url)
      video.appendChild(track)
      document.body.appendChild(video)
      track.track.mode='showing'
      await video.play()
      for(let i=0;i<100&&(!track.track.cues?.length||video.currentTime===0);i++)await new Promise(resolve=>setTimeout(resolve,40))
      video.pause()
      const result=[cue.trigger,video.videoWidth,video.currentTime>0,video.paused,track.track.cues?.[0]?.text]
      video.remove()
      return result
    })()`)
    assert.deepEqual(result,['opening',160,true,true,'The relay begins.'])
    console.log('PASS local synthetic cinematic, production playback, captions and stop')
  }finally{await closeResources(browser,site)}
}
