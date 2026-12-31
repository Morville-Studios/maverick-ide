import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {createServer} from 'vite'
import {maverickIdeService} from './tools/editor/ide-service.cjs'

import {projectEngine, inventory} from './tools/editor/engine-api.mjs'
const target=createRequire(import.meta.url)('./package.json').dependencies['@morvillestudios/maverick']
const ui=fileURLToPath(new URL('./tools/editor/',import.meta.url))
const prefix='/tools/editor/'

// Serve the existing Studio URLs without installing a single editor file in the game.
// Resolve client modules from the game's root so Play and the Studios use its engine.
function studios(root,projectId,engine,tabs,control){
  let catalogue
  const local=path.join(root,'tools','editor')
  const assets=new Set(fs.readdirSync(ui).filter(name=>/^[\w.-]+\.(?:html|m?js|css|json)$/.test(name)))
  const source=name=>fs.readFileSync(path.join(ui,name),'utf8')
  return {
    name:'maverick-independent-studios',enforce:'pre',
    resolveId(id,importer){
      const raw=id.split('?')[0]
      if(!/\.m?js$/.test(raw))return
      const file=raw.startsWith(prefix)?path.join(root,raw):
        raw.startsWith('.')&&importer?path.resolve(path.dirname(importer),raw):path.resolve(raw)
      if(path.dirname(file)===local&&assets.has(path.basename(file)))return file.replaceAll('\\','/')
    },
    load(id){
      const file=path.resolve(id.split('?')[0])
      if(file===path.join(local,'room-budgets.mjs')&&!engine.manifest.exports?.['./analysis'])
        return 'export const previewBudgets=undefined'
      if(path.dirname(file)===local&&assets.has(path.basename(file))&&/\.m?js$/.test(file))return source(path.basename(file))
    },
    configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        const url=new URL(req.url,'http://localhost')
        if(!url.pathname.startsWith(prefix))return next()
        const name=url.pathname.slice(prefix.length)||'index.html'
        if(name==='room-control'&&control){
          const host='127.0.0.1:'+server.httpServer.address().port
          if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||
            req.headers['content-type']!=='application/json')return res.writeHead(403).end()
          try{
            let size=0
            const chunks=[]
            for await(const chunk of req){
              if((size+=chunk.length)>2048)throw Error('Oversized Room report.')
              chunks.push(chunk)
            }
            const result=control.poll(JSON.parse(Buffer.concat(chunks)))
            res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result))
          }catch(error){res.writeHead(400).end(error.message)}
          return
        }
        if(name==='open-tab'&&tabs){
          const host='127.0.0.1:'+server.httpServer.address().port
          const id=url.searchParams.get('id'),page=url.searchParams.get('page')
          if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||
            !/^[a-f0-9-]{36}$/.test(id)||!assets.has(page)||!page.endsWith('.html'))return res.writeHead(403).end()
          if(url.searchParams.has('closed'))tabs.delete(id)
          else if(tabs.has(id)||tabs.size<256)tabs.set(id,{page,time:Date.now()})
          return res.writeHead(204).end()
        }
        if(name==='engine-api.json'){
          try{
            catalogue??=inventory(engine)
            res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'application/json'}).end(JSON.stringify({...await catalogue,target}))
          }catch(error){catalogue=undefined;next(error)}
          return
        }
        if(!assets.has(name)){res.writeHead(404).end();return}
        if(/\.m?js$/.test(name)||url.searchParams.has('html-proxy'))return next()
        try{
          let body=source(name)
          const html=name.endsWith('.html')
          if(html){
            body=body.replace('__MAVERICK_PROJECT_ID__',JSON.stringify(projectId).replaceAll('<','\\u003c'))
            if(tabs){
              const tab='<script type="module" data-studio-session src="/tools/editor/session-tab.js"></script>'
              body=/<\/head>/i.test(body)?body.replace(/<\/head>/i,tag=>tab+tag):body.replace(/<title\b/i,tag=>tab+tag)
            }
            body=await server.transformIndexHtml(prefix+name,body)
          }
          res.writeHead(200,{'Cache-Control':'no-store','Content-Type':html?'text/html; charset=utf-8':name.endsWith('.css')?'text/css':'application/json'})
          res.end(body)
        }catch(error){next(error)}
      })
    }
  }
}
export async function openGame(directory,{port=0,open=false,tabs,control}={}){
  const root=fs.realpathSync(directory)
  const index=JSON.parse(fs.readFileSync(path.join(root,'maverick.project.json'),'utf8'))
  const game=createRequire(path.join(root,'package.json'))
  if(!index.projectId||!Number.isSafeInteger(index.schemaVersion)||index.schemaVersion<1||index.schemaVersion>6)
    throw Error('Unsupported project. Check its version with the game project tools before editing.')
  const check=game('./tools/project.cjs')
  if(typeof check.validate!=='function'||typeof check.applyOperation!=='function')throw Error('Missing checked project operations')
  const engine=projectEngine(root)
  const plugins=[studios(root,index.projectId,engine,tabs,control),maverickIdeService()]
  // A legacy config can register a second editing service. Only load the room runtime.
  const room=['./tools/room-files.cjs','./tools/editor/room-files.cjs'].find(file=>fs.existsSync(path.join(root,file)))
  if(room)plugins.push(game(room).roomEntry())
  // A late cinematic import can invalidate the viewport's shared renderer state
  // when Vite reoptimizes an already open Room Studio session.
  const optimizeDeps = room ? {include:['three','three/examples/jsm/utils/BufferGeometryUtils.js',
    ...(engine.manifest.exports?.['./analysis']?['@morvillestudios/maverick/analysis']:[]),
    '@morvillestudios/maverick/render3d',
    '@morvillestudios/maverick/production','@morvillestudios/maverick/cinematic']} : {}
  const server=await createServer({root,configFile:false,plugins,optimizeDeps,logLevel:'error',
    server:{host:'127.0.0.1',port,hmr:false,open:open?prefix+'index.html':false,
      // Vite indexes new public files through watcher events, even without HMR.
      watch:{ignored:['**/.maverick-room/**']}}})
  try{await server.listen();return server}catch(e){await server.close();throw e}
}
export async function openHub({open=false,settings}={}){
  const {workspace}=await import('./tools/workspace.mjs')
  const hub=workspace({openGame,settings})
  const app=await createServer({
    root:ui,configFile:false,logLevel:'error',appType:'mpa',
    plugins:[{name:'workspace',configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        const route=req.url.split('?')[0]
        if(route==='/'||route==='/index.html'){
          res.writeHead(302,{Location:'/projects.html'}).end()
          return
        }
        if(route!=='/__workspace')return next()
        const host='127.0.0.1:'+server.httpServer.address().port
        const reply=(code,data)=>res.writeHead(code,{'Cache-Control':'no-store','Content-Type':'application/json'}).end(JSON.stringify(data))
        if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||
          req.headers['content-type']!=='application/json'||req.headers['x-maverick-hub']!=='1')
          return reply(403,{error:'Use the local Project hub.'})
        try{
          const chunks=[]
          let length=0
          for await(const chunk of req){
            length+=chunk.length
            if(length>1024*1024)throw Error('Request too large.')
            chunks.push(chunk)
          }
          const request=new AbortController()
          res.once('close',()=>request.abort())
          const response=await hub.run(JSON.parse(Buffer.concat(chunks).toString()),request.signal)
          if(!res.destroyed)reply(200,response)
        }catch(error){if(!res.destroyed)reply(400,{error:error.message})}
      })
    }}],
    server:{host:'127.0.0.1',port:0,cors:false,headers:{'X-Frame-Options':'DENY'},open:open?'/projects.html':false}
  })
  async function close(){
    try{await hub.close()}finally{await app.close()}
  }
  try{await app.listen();return {httpServer:app.httpServer,close}}
  catch(error){await close();throw error}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const project=process.argv.slice(2).find(s=>s!=='--no-open')
  const open=!process.argv.includes('--no-open')
  const page=project?prefix+'index.html':'/projects.html'
  const app=project?await openGame(project,{open}):await openHub({open})
  console.log('Maverick IDE http://127.0.0.1:'+app.httpServer.address().port+page)
}
