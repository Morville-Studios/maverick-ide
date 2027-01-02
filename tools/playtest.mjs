import {browserSession} from './browser-session.mjs'
import {playerSession} from './player-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {extname} from 'node:path'

const origin='https://game.invalid'
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',
  wasm:'application/wasm',json:'application/json',png:'image/png',jpg:'image/jpeg',
  jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',wav:'audio/wav',mp3:'audio/mpeg',
  ogg:'audio/ogg',glb:'model/gltf-binary',gltf:'model/gltf+json',woff2:'font/woff2',ttf:'font/ttf'}

// The MCP schema checks individual fields. Reject ambiguous or expensive
// combinations before a build and before opening a browser.
export function validatePad(keys,pad){
  if(pad===undefined)return
  if(keys.length||!Array.isArray(pad)||!pad.length||pad.length>64)throw Error('Use keys=[] with 1–64 pad samples.')
  let total=0
  for(const {frames,buttons,axes=[0,0,0,0],connected=true} of pad){
    if(!Number.isInteger(frames)||frames<1||frames>60||(total+=frames)>360)throw Error('Pad trace exceeds the frame budget.')
    if(!Array.isArray(buttons)||buttons.length>17||new Set(buttons).size!==buttons.length||
      buttons.some(b=>!Number.isInteger(b)||b<0||b>16)||
      !Array.isArray(axes)||axes.length!==4||axes.some(a=>!Number.isFinite(a)||Math.abs(a)>1)||
      typeof connected!=='boolean'||(!connected&&(buttons.length||axes.some(Boolean))))
      throw Error('Invalid standard pad state. Disconnect with neutral controls.')
  }
}

// This function runs in the isolated page. Only replace device polling.
// The game's InputManager still owns bindings, edges and fixed tick timing.
export async function tracePad(samples){
  let device=null,reads=0
  Object.defineProperty(navigator,'getGamepads',{value:()=>{
    reads++
    return [device,null,null,null]
  }})
  const frame=()=>new Promise(requestAnimationFrame)
  await frame()
  for(const {frames,buttons,axes=[0,0,0,0],connected=true} of samples){
    device=connected?{id:'Synthetic standard gamepad',index:0,mapping:'standard',connected,
      timestamp:performance.now(),axes,buttons:Array.from({length:17},(_,i)=>{
        const pressed=buttons.includes(i)
        return {pressed,touched:pressed,value:Number(pressed)}
      })}:null
    for(let i=0;i<frames;i++)await frame()
  }
  if(device){
    device.axes=[0,0,0,0]
    device.buttons=device.buttons.map(()=>({pressed:false,touched:false,value:0}))
  }
  return reads
}

// Serve only the exact bytes checked for the archive. No caller-controlled URLs,
// script expressions, browser profiles or paths cross the tool boundary.
export async function playtestBuild(snapshot,keys,signal,pad){
  signal.throwIfAborted()
  validatePad(keys,pad)
  const browser=await browserSession(editorBrowser,false,{signal})
  const {send,evaluate,errors}=playerSession(browser)
  let missing=0,blocked=0
  async function respond({requestId,request}){
    const url=new URL(request.url)
    if(url.origin!==origin||request.method!=='GET'){
      blocked++
      return send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'})
    }
    const file=decodeURIComponent(url.pathname.slice(1))||'index.html'
    const data=snapshot.get(file)
    if(!data&&file!=='favicon.ico')missing++
    const type=types[extname(file).slice(1).toLowerCase()]||'application/octet-stream'
    await send('Fetch.fulfillRequest',{requestId,responseCode:data?200:404,
      responseHeaders:[{name:'Content-Type',value:type},{name:'Content-Security-Policy',
        value:"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; frame-src 'none'; object-src 'none'"}],
      body:data?.toString('base64')??''})
  }
  try{
    signal.throwIfAborted()
    browser.socket.addEventListener('message',event=>{
      const msg=JSON.parse(event.data)
      if(msg.method==='Fetch.requestPaused')respond(msg.params).catch(()=>errors.push('Request failed'))
    })
    await send('Runtime.enable')
    if(pad)await send('Emulation.setFocusEmulationEnabled',{enabled:true})
    await send('Emulation.setDeviceMetricsOverride',{width:960,height:540,deviceScaleFactor:1,mobile:false})
    await send('Fetch.enable',{patterns:[{urlPattern:'*'}]})
    await send('Page.navigate',{url:origin+'/'})
    const visible=`location.origin==='https://game.invalid' && !document.querySelector('[data-maverick-loading]') &&
      [...document.querySelectorAll('canvas')].some(c=>c.width&&c.height&&c.clientWidth&&c.clientHeight)`
    for(let i=0;!(await evaluate(visible));i++){
      if(errors.some(message=>message?.includes('webgl2-unavailable')))
        throw Error('Production game did not show a canvas. WebGL2 is unavailable in the playtest browser.')
      if(i>=200||errors.length)throw Error('Production game did not show a canvas.')
      await wait(100,undefined,{signal})
    }
    await wait(400,undefined,{signal})
    if(keys.length&&!await evaluate(`(()=>{
      const target=[...document.querySelectorAll('canvas')].find(c=>c.width&&c.height&&c.clientWidth&&c.clientHeight)
      if(!target||document.querySelector('dialog[open]'))return false
      if(!target.hasAttribute('tabindex'))target.tabIndex=-1
      target.focus({preventScroll:true})
      return document.activeElement===target
    })()`))throw Error('Canvas unavailable for keyboard input.')
    for(const code of keys){
      const key=code==='Space'?' ':code
      await send('Input.dispatchKeyEvent',{type:'keyDown',key,code})
      await wait(200,undefined,{signal})
      await send('Input.dispatchKeyEvent',{type:'keyUp',key,code})
    }
    const diagnostics={keys}
    if(pad){
      const reads=await evaluate('('+tracePad.toString()+')('+JSON.stringify(pad)+')')
      diagnostics.pad={source:'synthetic-standard',frames:pad.reduce((n,s)=>n+s.frames,0),steps:pad.length,reads}
    }
    await wait(300,undefined,{signal})
    if(!await evaluate(visible))throw Error('Game left the capture viewport.')
    const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})
    return {image:Buffer.from(capture.data,'base64'),diagnostics:{exceptions:errors.length,missing,blocked,...diagnostics}}
  }finally{
    await browser.close()
  }
}
