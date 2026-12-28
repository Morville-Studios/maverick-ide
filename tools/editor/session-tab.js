// Report the open Studio only. No draft contents or file selection leave this tab.
const page=location.pathname.split('/').pop()||'index.html'
const id=crypto.randomUUID()
let timer
function report(closed=false){
  const url='/tools/editor/open-tab?id='+id+'&page='+encodeURIComponent(page)+(closed?'&closed=1':'')
  fetch(url,{method:'POST',keepalive:closed}).catch(()=>clearInterval(timer))
}
function start(){
  clearInterval(timer)
  report()
  timer=setInterval(report,30000)
}
start()
window.addEventListener('pageshow',event=>{if(event.persisted)start()})
window.addEventListener('pagehide',()=>{clearInterval(timer);report(true)})
