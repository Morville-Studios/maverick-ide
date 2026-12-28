export function shareSimulation($,state){
  if(!document.querySelector('script[data-studio-session]'))return
  const button=$('share-room')
  button.hidden=false
  let current,pollTimer,playTimer
  async function send(tab,action,ack){
    const response=await fetch('/tools/editor/room-control',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({tab,action,ack}),keepalive:action==='release',signal:AbortSignal.timeout(3000)})
    if(!response.ok)throw Error(await response.text())
    return response.json()
  }
  function pause(){
    if(playTimer&&state().running)$('play').click()
    clearTimeout(playTimer)
    playTimer=undefined
  }
  function revoke(){
    const tab=current
    current=undefined
    clearTimeout(pollTimer)
    pause()
    button.textContent='Allow agent controls'
    button.setAttribute('aria-pressed','false')
    if(tab)send(tab,'release').catch(()=>{})
  }
  function apply({command,roomRevision,expires,id}){
    const before=state()
    if(before.refused||before.revision!==roomRevision||expires<=Date.now()||document.hidden)return {id,refused:true}
    if(command==='step'||command==='stop'){
      pause()
      $(command).click()
    }else if(command==='pause'&&before.running){
      $('play').click()
      pause()
    }else if(command==='play'&&!before.running){
      $('play').click()
      playTimer=setTimeout(pause,10000)
    }
    button.textContent='Revoke agent controls · '+command
    return {id,...state()}
  }
  async function poll(tab,action='poll',ack){
    try{
      const request=await send(tab,action,ack)
      if(tab!==current)return
      if(request.id)return poll(tab,'poll',apply(request))
      pollTimer=setTimeout(()=>poll(tab),350)
    }catch(error){
      if(tab!==current)return
      revoke()
      $('status').textContent='Agent controls stopped · '+error.message
    }
  }
  button.onclick=()=>{
    if(current)return revoke()
    if(state().refused||!state().revision){
      $('status').textContent='End previews and save the Room before sharing.'
      return
    }
    current=crypto.randomUUID()
    button.textContent='Revoke agent controls'
    button.setAttribute('aria-pressed','true')
    poll(current,'share')
  }
  window.addEventListener('pagehide',revoke)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)revoke()})
}
