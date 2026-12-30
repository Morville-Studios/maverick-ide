import {temporaryScope} from './temporary.mjs'
import {gameBuildConfig} from '../editor/game-build-template.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createServer} from 'vite'
import {openGame} from '../../server.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {browserSession,closeResources} from './browser-session.mjs'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const artifacts=path.join(repo,'.artifacts')

// Work only on disposable fixtures. Never edit the author's game or the pilot sources.
function prepare(mode,temporary){
  const root=path.join(temporary.directory(path.join(artifacts,'studios-')),'game')
  if(mode==='management'){
    fs.cpSync(path.join(repo,'fixtures/management'),root,{recursive:true,
      filter:source=>!['node_modules','dist','.artifacts'].includes(path.basename(source))})
    fs.mkdirSync(path.join(root,'tools'),{recursive:true})
    fs.writeFileSync(path.join(root,'vite.config.cjs'),gameBuildConfig(),{flag:'wx'})
    const manifest=JSON.parse(fs.readFileSync(path.join(repo,'tools/editor/new-project-template.json')))
    for(const file of manifest.files.filter(item=>/^tools\/project[\w-]*\.cjs$/.test(item.path)))
      fs.writeFileSync(path.join(root,file.path),file.text)
  }else{
    const options=mode==='nested'?['--width','800','--height','450']:
      mode==='assets'?['--template','visual-game']:[]
    const id=mode==='workspace'?'ide-workspace-qa':'studio-smoke'
    execFileSync(process.execPath,[path.join(repo,'tools/qa/scaffold.mjs'),root,'--project-id',id,...options])
  }
  if(mode!=='standalone')installRuntime(root)
  if(mode==='nested')npm(['run','build'],root)
  return root
}

// Standalone Studios exercise folder-based editing without the save service.
// Vite resolves the installed engine, including imports in inline module scripts.
async function standalone(root,port,temporary){
  const files=new Map()
  if(root){
    const dist=path.join(root,'dist')
    for(const name of fs.readdirSync(dist,{recursive:true})){
      const file=path.join(dist,name)
      if(fs.statSync(file).isFile())files.set('/nested/game/'+name.replaceAll('\\','/'),file)
    }
  }
  // Folder-only Studio pages still contain the hosted Play branch. Resolve
  // its optional dynamic import against a real wizard output.
  fs.mkdirSync(artifacts,{recursive:true})
  const game=root??prepare('standalone',temporary)
  const server=await createServer({
    cacheDir:path.join(game,'node_modules/.vite-studio-qa'),
    optimizeDeps:{include:['@morvillestudios/maverick/production']},
    resolve:{alias:{'../../src/game/MyGame.ts':path.join(game,'src/game/MyGame.ts')}},
    root:path.join(repo,'tools'),configFile:false,logLevel:'error',appType:'mpa',
    server:{host:'127.0.0.1',port,strictPort:true,hmr:false},
    plugins:[{
      name:'standalone-smoke',
      transformIndexHtml:{order:'pre',handler:html=>html.replace('__MAVERICK_PROJECT_ID__','null')},
      configureServer(app){
        app.middlewares.use((req,res,next)=>{
          const url=new URL(req.url,'http://localhost')
          if(!url.pathname.startsWith('/nested/game/'))return next()
          const file=files.get(url.pathname==='/nested/game/'?url.pathname+'index.html':url.pathname)
          if(!file){res.writeHead(404).end();return}
          const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}
          res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'})
          res.end(fs.readFileSync(file))
        })
      }
    }]
  })
  try{await server.listen()}catch(error){await closeResources(server);throw error}
  return server
}

export async function navigate(send,url){
  const response=await send('Page.navigate',{url})
  if(response.result?.errorText)throw new Error(response.result.errorText)
  const expression='location.href==='+JSON.stringify(url)+" && document.readyState==='complete'"
  for(let i=0;i<300;i++){
    const page=await send('Runtime.evaluate',{expression,returnByValue:true})
    if(page.result?.result?.value)return
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  throw new Error('Timed out loading '+url)
}

export async function studioCheck(mode,check){
  fs.mkdirSync(artifacts,{recursive:true})
  const temporary=temporaryScope()
  let session,server
  try{
    const root=mode==='standalone'?undefined:prepare(mode,temporary)
    server=['standalone','nested'].includes(mode)?await standalone(root,0,temporary):await openGame(root)
    if(mode!=='service-api')session=await browserSession(editorBrowser)
    const origin='http://127.0.0.1:'+server.httpServer.address().port
    await check({root,origin,server,socket:session?.socket})
  }finally{
    try{await closeResources(session,server)}finally{temporary.dispose()}
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const temporary=temporaryScope()
  try{
    const server=await standalone(undefined,4198,temporary)
    try{
      console.log('Standalone Studios http://127.0.0.1:'+server.httpServer.address().port+'/editor/index.html')
      await new Promise(resolve=>{
        process.once('SIGINT',resolve)
        process.once('SIGTERM',resolve)
        server.httpServer.once('close',resolve)
      })
    }finally{await closeResources(server)}
  }finally{temporary.dispose()}
}
