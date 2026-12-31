'use strict'
// Runtime only. No IDE server, local HTTP port, user browser or Node bridge.
const {app, BrowserWindow, protocol, session, dialog} = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const {name, title} = require('./package.json')
const origin = 'game://' + name
const data = path.join(app.getPath('appData'), 'MaverickGames', name)
fs.mkdirSync(data, {recursive:true})
app.setPath('userData', data)
if(process.platform==='win32')app.setAppUserModelId('MaverickGames.' + name)
app.commandLine.appendSwitch('disable-background-networking')
protocol.registerSchemesAsPrivileged([{scheme:'game', privileges:{
  standard:true, secure:true, supportFetchAPI:true, corsEnabled:true
}}])

const {createHash} = require('node:crypto')
const files = new Map(require('./inventory.json').map(f => ['/' + f.path,f.sha256]))
const types = {html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',
  json:'application/json',wasm:'application/wasm',glb:'model/gltf-binary',gltf:'model/gltf+json',
  png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',
  woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',vtt:'text/vtt',avif:'image/avif'}
// Only the wizard’s fixed loading timer is inline. See desktop.test.mjs.
const csp = "default-src 'none'; script-src 'self' 'sha256-f4c2In/tgJQ27GjrlMREBTWh+eJuTOyBPzUc7PK9Mgs='; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' data: blob:; worker-src 'self' blob:; media-src 'self' blob:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
async function resource(request) {
  const url = new URL(request.url)
  let file
  try { file = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname) }
  catch { return new Response(null,{status:400}) }
  if (!request.url.startsWith(origin + '/') || request.method !== 'GET' || !files.has(file))
    return new Response(null, {status:404})
  const bytes = await fs.promises.readFile(path.join(__dirname,'web',file))
  if(createHash('sha256').update(bytes).digest('hex')!==files.get(file))return new Response(null,{status:500})
  return new Response(bytes, {headers:{
    'Content-Type':types[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream',
    'Content-Security-Policy':csp, 'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-store'
  }})
}
let window
function failure(error) {
  dialog.showErrorBox(title, 'The game could not start. '+error.message)
  app.quit()
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(async () => {
    const local = session.defaultSession
    local.protocol.handle('game',resource)
    local.setPermissionCheckHandler((contents,permission) => contents===window?.webContents && permission==='fullscreen')
    local.setPermissionRequestHandler((contents,permission,reply) => reply(contents===window?.webContents && permission==='fullscreen'))
    local.on('will-download',event => event.preventDefault())
    local.webRequest.onBeforeRequest(({url},reply) => reply({cancel:!(url.startsWith(origin+'/') || url.startsWith('blob:') || url.startsWith('data:'))}))
    window = new BrowserWindow({
      title,width:1280,height:720,useContentSize:true,minWidth:800,minHeight:500,
      backgroundColor:'#111926',autoHideMenuBar:true,
      webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,
        devTools:false,webviewTag:false,spellcheck:false}
    })
    window.removeMenu()
    const contents = window.webContents
    contents.setWindowOpenHandler(() => ({action:'deny'}))
    contents.on('will-navigate',event => event.preventDefault())
    contents.on('will-attach-webview',event => event.preventDefault())
    contents.on('render-process-gone',(_,details) => failure(Error(details.reason)))
    window.on('closed',() => {window=null})
    await window.loadURL(origin+'/')
  }).catch(failure)
}
