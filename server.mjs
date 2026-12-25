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
function studios(root,projectId,engine){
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
      if(path.dirname(file)===local&&assets.has(path.basename(file))&&/\.m?js$/.test(file))return source(path.basename(file))
    },
    configureServer(server){
      server.middlewares.use(async(req,res,next)=>{
        const url=new URL(req.url,'http://localhost')
        if(!url.pathname.startsWith(prefix))return next()
        const name=url.pathname.slice(prefix.length)||'index.html'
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
            body=await server.transformIndexHtml(prefix+name,body)
          }
          res.writeHead(200,{'Cache-Control':'no-store','Content-Type':html?'text/html; charset=utf-8':name.endsWith('.css')?'text/css':'application/json'})
          res.end(body)
        }catch(error){next(error)}
      })
    }
  }
}
export async function openGame(directory,{port=0,open=false}={}){
  const root=fs.realpathSync(directory)
  const index=JSON.parse(fs.readFileSync(path.join(root,'maverick.project.json'),'utf8'))
  const game=createRequire(path.join(root,'package.json'))
  if(!index.projectId||!Number.isSafeInteger(index.schemaVersion)||index.schemaVersion<1||index.schemaVersion>6)
    throw Error('Unsupported project. Check its version with the game project tools before editing.')
  const check=game('./tools/project.cjs')
  if(typeof check.validate!=='function'||typeof check.applyOperation!=='function')throw Error('Missing checked project operations')
  const engine=projectEngine(root)
  const plugins=[studios(root,index.projectId,engine),maverickIdeService()]
  // A legacy config can register a second editing service. Only load the room runtime.
  const room=['./tools/room-files.cjs','./tools/editor/room-files.cjs'].find(file=>fs.existsSync(path.join(root,file)))
  if(room)plugins.push(game(room).roomEntry())
  // A late cinematic import can invalidate the viewport's shared renderer state
  // when Vite reoptimizes an already open Room Studio session.
  const optimizeDeps = room ? {include:['@morvillestudios/maverick/render3d',
    '@morvillestudios/maverick/production','@morvillestudios/maverick/cinematic']} : {}
  const server=await createServer({root,configFile:false,plugins,optimizeDeps,logLevel:'error',
    server:{host:'127.0.0.1',port,hmr:false,open:open?prefix+'index.html':false,
      watch:{ignored:['**/.maverick-room/**','**/public/room.json*']}}})
  try{await server.listen();return server}catch(e){await server.close();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const project=process.argv.slice(2).find(s=>s!=='--no-open')
  const open=!process.argv.includes('--no-open')
  const page=project?prefix+'index.html':'/new-project.html'
  const app=project?await openGame(project,{open}):await createServer({
    root:ui,configFile:false,logLevel:'error',appType:'mpa',
    plugins:[{name:'wizard-entry',configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const route=req.url.split('?')[0]
        if(route==='/'||route==='/index.html'){
          res.writeHead(302,{Location:page}).end()
        }else next()
      })
    }}],
    server:{host:'127.0.0.1',port:0,open:open?page:false}
  })
  if(!project)await app.listen()
  console.log('Maverick IDE http://127.0.0.1:'+app.httpServer.address().port+page)
}
