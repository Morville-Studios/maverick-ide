import {setTimeout as wait} from 'node:timers/promises'
export function playerSession(browser){
  const {socket}=browser,calls=new Map(),errors=[]
  let serial=0
  socket.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)
    calls.get(m.id)?.(m)
  }
  socket.addEventListener('close',()=>{
    for(const settle of calls.values())settle({error:{message:'Browser closed.'}})
  })
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    if(socket.readyState!==WebSocket.OPEN)return reject(Error('Browser closed.'))
    const id=++serial
    const timer=setTimeout(()=>{calls.delete(id);reject(Error(method+' timed out'))},30000)
    calls.set(id,m=>{clearTimeout(timer);calls.delete(id);m.error?reject(Error(m.error.message)):resolve(m.result)})
    socket.send(JSON.stringify({id,method,params}))
  })
  const evaluate=async expression=>{
    const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
    if(exceptionDetails)throw Error(exceptionDetails.exception?.description)
    return result.value
  }
  const ready=async()=>{
    for(let i=0;i<400;i++){
      await wait(100)
      if(await evaluate("!!document.querySelector('#game-root canvas') && !document.querySelector('[data-maverick-loading]') && !!document.querySelector('dialog')"))return
    }
    throw Error(JSON.stringify(errors)+' '+await evaluate('document.body.innerText'))
  }
  return {send,evaluate,ready,errors}
}
