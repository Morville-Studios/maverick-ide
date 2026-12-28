const el=id=>document.getElementById('feedback-'+id)
const frame=el('game')
let start,session=0,recorder,stream,timer,animation,copyTimer
const note=message=>el('note').textContent=message
function controls(playing){
  el('play').disabled=playing
  for(const id of ['mark','close','still','record'])el(id).disabled=!playing
}
const elapsed=()=>((performance.now()-start)/1000).toFixed(2)+' s'
function canvas(){
  const target=frame.contentDocument?.querySelector('#game-root canvas,canvas')
  if(!target||frame.hidden)throw Error('Wait for the game canvas to appear.')
  return target
}
function media(id,blob,name){
  const link=el(id)
  if(link.href)URL.revokeObjectURL(link.href)
  link.hidden=!blob
  link.removeAttribute('href')
  if(blob){
    link.href=URL.createObjectURL(blob)
    link.download=name
  }
}
function stop(){
  clearTimeout(timer)
  clearInterval(copyTimer)
  if(recorder?.state==='recording')recorder.stop()
  stream?.getTracks().forEach(track=>track.stop())
  stream=null
  el('stop').disabled=true
  el('record').disabled=frame.hidden||!!recorder
  el('voice').checked=false
}
function close(){
  session++
  frame.hidden=true
  stop()
  controls(false)
  cancelAnimationFrame(animation)
  frame.removeAttribute('src')
}
el('close').onclick=close
el('stop').onclick=stop
el('play').onclick=()=>{
  const id=++session
  controls(true)
  el('record').disabled=!!recorder
  frame.hidden=false
  el('errors').textContent=''
  el('timing').textContent='Loading…'
  start=performance.now()
  frame.onload=()=>{
    if(session!==id)return
    const win=frame.contentWindow
    const log=value=>{
      if(session===id)el('errors').textContent=(el('errors').textContent+elapsed()+' · '+String(value).slice(0,500)+'\n').slice(-4000)
    }
    win.addEventListener('error',event=>log(event.message))
    win.addEventListener('unhandledrejection',event=>log(event.reason))
    for(const level of ['warn','error']){
      const original=win.console[level].bind(win.console)
      win.console[level]=(...args)=>{original(...args);log(args.filter(arg=>typeof arg==='string').join(' '))}
    }
    let previous=performance.now(),frames=0
    function sample(now){
      if(session!==id)return
      frames++
      if(now-previous>=1000){
        el('timing').textContent=elapsed()+' · preview frame interval '+((now-previous)/frames).toFixed(1)+' ms · browser timing only'
        previous=now
        frames=0
      }
      animation=requestAnimationFrame(sample)
    }
    cancelAnimationFrame(animation)
    animation=requestAnimationFrame(sample)
  }
  frame.src='/index.html'
}
el('mark').onclick=()=>{
  const form=document.getElementById('issue')
  const field=form.elements.steps
  field.value+=(field.value?'\n':'')+'At '+elapsed()+' · '
  field.dispatchEvent(new Event('input',{bubbles:true}))
  field.focus()
}
el('still').onclick=()=>{
  const id=session
  frame.contentWindow.requestAnimationFrame(()=>{
    if(session!==id)return
    try{
      canvas().toBlob(blob=>{
        if(session!==id||!blob)return
        media('download',blob,'playtest.png')
        el('image').src=el('download').href
        el('image').hidden=false
        note('Frame captured at '+elapsed())
      })
    }catch(error){note(error.message)}
  })
}
el('record').onclick=async()=>{
  const voice=el('voice').checked
  if(!confirm('Record the game canvas'+(voice?' and your microphone':' without sound')+' locally for up to 60 seconds?'))return
  const id=session
  el('record').disabled=true
  try{
    if(!window.MediaRecorder)throw Error('Recording unavailable in this browser.')
    const source=canvas()
    const buffer=document.createElement('canvas')
    const scale=Math.min(1,1280/source.width,720/source.height)
    buffer.width=Math.max(1,Math.round(source.width*scale))
    buffer.height=Math.max(1,Math.round(source.height*scale))
    const context=buffer.getContext('2d')
    const paint=()=>context.drawImage(source,0,0,buffer.width,buffer.height)
    stream=buffer.captureStream(24)
    if(voice){
      note('Waiting for microphone permission…')
      const mic=await navigator.mediaDevices.getUserMedia({audio:true})
      if(id!==session){mic.getTracks().forEach(t=>t.stop());return}
      mic.getAudioTracks().forEach(t=>stream.addTrack(t))
    }
    const mimeType=voice?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8'
    const parts=[],current=new MediaRecorder(stream,MediaRecorder.isTypeSupported(mimeType)?{mimeType}:undefined)
    recorder=current
    current.ondataavailable=event=>{
      if(!event.data.size)return
      parts.push(event.data)
      if(current.state==='recording')note('Recording '+(voice?'with microphone':'without audio')+' · '+parts.length+' segments')
    }
    current.onstop=()=>{
      if(current!==recorder)return
      recorder=null
      stop()
      if(parts.length){
        media('video',new Blob(parts,{type:current.mimeType}),'playtest.'+(current.mimeType.includes('mp4')?'mp4':'webm'))
        note('Recording stopped. Save the local file before leaving.')
      }else note('No frames recorded.')
    }
    current.onerror=event=>{stop();note('Capture interrupted · '+event.error.message)}
    current.start(500)
    paint()
    copyTimer=setInterval(paint,1000/24)
    note(voice?'Recording canvas and microphone':'Recording canvas without audio')
    el('stop').disabled=false
    timer=setTimeout(stop,60000)
  }catch(error){if(id===session){recorder=null;stop();note(error.message)}}
}
window.addEventListener('pagehide',event=>{
  close()
  if(!event.persisted){media('download');media('video')}
})
