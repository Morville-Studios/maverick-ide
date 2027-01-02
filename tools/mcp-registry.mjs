import {commands} from './room-control.mjs'
import {roomReview} from './room-review.mjs'
import {skillSession} from './skill-session.mjs'
import {playtestBuild,validatePad} from './playtest.mjs'
import {randomUUID,createHash} from 'node:crypto'
import {scenarioRevision} from './scenarios.mjs'
import {createGame,previewGame,wizardReceipt,inspect} from './workspace.mjs'
import {checkedWebBuild} from './editor/web-build.mjs'
import {deliveryTargets} from './desktop-electron/targets.mjs'
import {deliver} from './delivery.mjs'
import {operations,checks} from './mcp-jobs.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {fromJsonSchema} from '@modelcontextprotocol/server'
import {openCodeProject,readCodeSource} from './editor/code-project.mjs'
import {creation} from './creation.cjs'
import {directory,reviewSession} from './review.mjs'
import {projectEngine,inventory} from './editor/engine-api.mjs'
import {openManagedProject,readManagedScene} from './editor/managed-project.mjs'
import {scenarioService} from './scenario-service.cjs'
import {runGate} from './editor/ide-service.cjs'

const version='0.19.0'
const text={type:'string',minLength:1,maxLength:160}
const long={type:'string',minLength:1,maxLength:32000}
const digest={type:'string',pattern:'^[a-f0-9]{64}$'}
const flag={type:'boolean',const:true}
const scope={projectId:text,revision:digest}
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false})
const outcomes={
  import_cinematic:'file revision token',import_character:'file revision token sha256',control_room:'command roomRevision tick running',inspect_room:'revision roomRevision nodes actors assets',propose_room:'revision file token sha256',
  playtest:'revision file sha256 bytes buildId diagnostics',
  start_skill:'runId skill instructions',finish_skill:'runId skill outcome',
  preview_project:'token projectId files sha256',create_project:'projectId revision',
  import_asset:'token file revision',open_project:'projectId revision sessionId',apply_plan:'version state',inspect_run:'runId version result',
  capabilities:'projectId revision engine modules tools',list_projects:'projects',inspect_project:'projectId revision resources',
  plan_game:'state version',propose_scene:'token file revision',propose_logic:'token file revision',apply_bundle:'file revision undo',
  analyze_game:'command engine result',run_check:'kind output',job_status:'jobId status',cancel_job:'jobId status',list_scenarios:'contract saved version',
  run_scenario:'scenario result version',package_game:'name buildId target',export_build:'file sha256 bytes'
}
function outputFor(key){
  const required=outcomes[key].split(' ')
  const properties=Object.fromEntries(required.map(field=>[field,
    ['sha256','revision','roomRevision'].includes(field)?digest:
    field==='tick'?{type:'integer',minimum:0}:field==='running'?{type:'boolean'}:
    ['nodes','actors','assets','files','projects','tools','modules','saved'].includes(field)?{type:'array'}:
    ['diagnostics','state','undo','contract','result','scenario'].includes(field)?{type:'object'}:
    field==='resources'?{type:['array','object']}:field==='bytes'?{type:'integer',minimum:0}:{type:'string'}]))
  return {type:'object',properties,required,additionalProperties:true}
}
function validator(schema){
  const standard=fromJsonSchema(schema)['~standard']
  return value=>standard.validate(value)
}
export function registry({root,create=false,write=false,execute=false,playtest=false,control,cast,cinematic,output,recordSkill=()=>{},checkGrant=async()=>{}}){
  root=fs.realpathSync(root)
  const lifetime=new AbortController()
  let playing=false
  const destination=output&&fs.statSync(output)
  function verifyOutput(){
    const now=fs.statSync(output)
    if(path.relative(output,fs.realpathSync(output))||now.dev!==destination.dev||now.ino!==destination.ino)throw Error('Export grant moved.')
  }
  const authorized=fs.statSync(root)
  const table=new Map()
  const skills=skillSession(version,recordSkill)
  const once=operations(),jobs=checks(root)
  const sessionId=randomUUID(),runs=new Map()
  let review,catalogue,planPreview
  const scoped=async input=>{
    const current=fs.statSync(root)
    if(current.dev!==authorized.dev||current.ino!==authorized.ino||path.relative(root,fs.realpathSync(root)))
      throw Error('Project root changed. Start a new session.')
    if(create)return
    const project=await openManagedProject(directory(root))
    if(input?.projectId!==undefined&&(project.index.projectId!==input.projectId||project.revision!==input.revision))
      throw Error('Stale or out-of-scope project.')
    return project
  }
  function add(key,description,inputSchema,access,run){
    if(create!==['preview_project','create_project'].includes(key))return
    if(access.includes('write')&&!write||access.includes('execute')&&!execute)return
    if(access.includes('write')||key==='run_check'||key==='cancel_job'){
      Object.assign(inputSchema.properties,{idempotencyKey:text,correlationId:text})
      inputSchema.required.push('idempotencyKey','correlationId')
    }
    const name='maverick_ide.'+key
    const spec={name,description,inputSchema,outputSchema:outputFor(key),
      annotations:{readOnlyHint:access==='read',openWorldHint:false},
      _meta:{'maverick/owner':'Maverick IDE','maverick/version':version,'maverick/access':access,'maverick/status':'experimental'}}
    table.set(name,{spec,output:validator(spec.outputSchema),validate:validator(inputSchema),run})
  }
  let staged
  const toggle={type:'boolean'}
  const count={type:'integer',minimum:0}
  const slug={...text,pattern:'^[a-z][a-z0-9-]*$'}
  const options=object({projectId:slug,projectName:slug,template:{enum:['room','starter','blank','platformer','top-down','isometric','visual-game']},
    width:count,height:count,basePath:{type:'string',description:'Use ./ for portable builds, / for site root or a path such as /games/demo/.'},
    profile:{enum:['performance','balanced','quality']},backend:{enum:['auto','webgl2','webgpu']},
    resolution:{enum:['low','medium','high']},savePolicy:{enum:['none','manual','checkpoint','hardcore']},
    startupScene:{enum:['starter','title']},inputPreset:{enum:['keyboard','keyboard-gamepad','all']},
    delivery:toggle,roomVR:toggle,characterStreaming:toggle,staticDetail:toggle,deviceScore:toggle,actorCollisions:toggle,maxHigh:count,maxShadows:count,
    requirements:{type:'object'},portraits:{type:'object'}},['projectId','projectName','template','width','height'])
  add('preview_project','Validate wizard options and list generated files in an empty creation grant.',object({options}),'read',input=>{
    if(fs.readdirSync(root).length)throw Error('Creation folder changed.')
    const project=previewGame(input.options)
    const token=randomUUID()
    const receipt=wizardReceipt(project)
    staged={token,options:structuredClone(input.options),sha256:receipt.sha256,expires:Date.now()+15*60*1000}
    return {token,projectId:project.projectId,options:input.options,...receipt}
  })
  add('create_project','Create the approved preview in the empty grant without installing or running code.',object({token:text,approved:flag}),'write',input=>{
    if(!staged||staged.token!==input.token||staged.expires<Date.now())throw Error('Preview the wizard options again.')
    const {options,sha256}=staged
    staged=null
    const {id,revision,pin}=createGame(root,options,sha256)
    return {projectId:id,revision,engine:pin,installed:false}
  })
  const projectTools=()=>createRequire(import.meta.url)(path.join(root,'tools/project.cjs'))
  const proposals=()=>review??=reviewSession(root)
  add('capabilities','Identify the granted game, installed APIs and effective permissions.',object({}),'read',async(_,p)=>{
    catalogue??=inventory(projectEngine(root))
    const api=await catalogue
    return {projectId:p.index.projectId,revision:p.revision,schema:p.index.schemaVersion,engine:api.version,
      modules:api.modules.map(m=>m.specifier),write,execute,...(cast?{cast:cast.summary}:{}),...(cinematic?{cinematic:cinematic.summary}:{}),tools:[...table.keys()]}
  })
  add('list_projects','List only the session grant.',object({}),'read',(_,p)=>({projects:[{id:p.index.projectId,revision:p.revision}]}))
  add('start_skill','Read and start one IDE workflow. No game action runs automatically.',
    object({...scope,skill:{enum:skills.names}}),'write',input=>skills.start(input.skill,table))
  add('finish_skill','Record the outcome of an active skill. Success requires the documented tool sequence.',
    object({...scope,runId:text,success:{type:'boolean'}}),'write',input=>skills.finish(input.runId,input.success))
  add('open_project','Open the already granted game after checking schema, pin, lock and installation. No grant switching.',
    object(scope),'read',input=>{
      const {ready,status,id,schema,pin}=inspect(root)
      if(!ready||id!==input.projectId)throw Error('Review the game folder. '+status)
      return {...input,sessionId,schema,engine:pin,status}
    })
  add('inspect_project','Read indexed resources and optionally one serialized scene, authored source and installed API matches.',
    object({...scope,scene:text,query:text,file:text},Object.keys(scope)),'read',async(input,p)=>{
      const result={projectId:p.index.projectId,revision:p.revision,resources:p.index.resources}
      if(input.file){
        const code=await openCodeProject(directory(root))
        if(code.revision!==p.revision)throw Error('Project changed while reading source.')
        const {source}=await readCodeSource(code,input.file)
        if(source.length>32000)throw Error('Use Code Studio to inspect a large source file.')
        result.source=source
      }
      if(input.scene)result.scene=await readManagedScene(p,input.scene)
      if(input.query){
        catalogue??=inventory(projectEngine(root))
        result.apis=(await catalogue).modules.flatMap(m=>m.members.filter(item=>
          item.name.toLowerCase().includes(input.query.toLowerCase())).map(item=>({...item,module:m.specifier}))).slice(0,40)
      }
      return result
    })
  const issueField={type:'string',minLength:1,maxLength:4000}
  const issue=object({severity:{type:'string',enum:['low','medium','high','critical']},
    location:issueField,expected:issueField,actual:issueField,steps:issueField,contentRevision:issueField})
  add('plan_game','Inspect creation history or preview one brief or candidate issue without writing. Only the owner can triage issues.',
    object({...scope,issue,brief:object(Object.fromEntries(['brief','audience','platform','genre','style','loop','constraints','controls'].map(key=>[key,long]))),
      features:{type:'array',items:text,maxItems:100},qa:{type:'array',items:text,maxItems:100}},Object.keys(scope)),
    'read',input=>{
      const state=creation(root,{mode:'ask'})
      if(!input.brief&&(input.features||input.qa)||input.brief&&input.issue)throw Error('Submit a brief with its checklist or a single issue.')
      if(!input.brief&&!input.issue)return state
      const request=input.issue?
        {projectId:input.projectId,revision:input.revision,...input.issue,operation:'issue',version:state.version}:
        {...input,operation:'brief',version:state.version}
      const plan=creation(root,{...request,mode:'plan'},{owner:false})
      planPreview={token:randomUUID(),request,expires:Date.now()+15*60*1000}
      return {...plan,token:planPreview.token}
    })
  add('apply_plan','Record a reviewed brief or candidate issue in local creation history. No triage, stage approval or external work.',
    object({...scope,token:text,approved:flag}),'write',input=>{
      if(!planPreview||planPreview.expires<Date.now()||planPreview.token!==input.token||
        planPreview.request.revision!==input.revision)throw Error('Review a current plan preview.')
      const {request}=planPreview
      planPreview=null
      return creation(root,{...request,approved:true,mode:'act'},{owner:false})
    })
  add('propose_scene','Preview a translation of existing unlocked scene instances with exact file preconditions.',
    object({...scope,scene:text,names:{type:'array',items:text,minItems:1,maxItems:100,uniqueItems:true},dx:{type:'number'},dy:{type:'number'}}),
    'read',input=>proposals().propose({...input,operation:'translate'}))
  add('import_asset','Preview a new small licensed PNG, PCM WAV or TTF. Review the hashes and apply with apply_bundle.',
    object({...scope,kind:{enum:['spritesheet','sound','font']},id:slug,filename:text,license:{type:'string',minLength:1,maxLength:500},
      sha256:digest,content:{type:'string',minLength:4,maxLength:96000}}),'read',input=>proposals().proposeAsset(input))
  add('propose_logic','Preview one exact excerpt replacement in authored game source.',
    object({...scope,file:text,search:long,replacement:{type:'string',maxLength:32000}}),
    'read',input=>proposals().propose({...input,operation:'code'}))
  const rooms=execute&&roomReview(root,async input=>{
    await scoped(input)
    await checkGrant()
    lifetime.signal.throwIfAborted()
  })
  if(cinematic)add('import_cinematic','Preview one approved cinematic delivery at a new local resource ID and game trigger. Review before apply_bundle.',
    object({...scope,manifest:digest,artifactId:text,sourceRevision:text,id:slug,trigger:slug}),
    'read',input=>cinematic.preview(input))
  if(cast)add('import_character','Preview one approved tier. Use a lowercase letter-led slug for a new actor or an exact saved ID for replacement. Review change.inventory before apply_bundle.',
    object({...scope,roomRevision:digest,manifest:digest,castProject:text,castRevision:text,member:text,
      lod:{enum:['gameplay','crowd','rts','cinematic']},actor:text,replace:toggle,license:{type:'string',minLength:1,maxLength:500}}),
    'execute',input=>{
      if(!input.replace&&!new RegExp(slug.pattern).test(input.actor))throw Error('Use a letter-led slug for a new actor.')
      return rooms.proposeCast(input,cast)
    })
  if(control)add('control_room','Operate the explicitly shared saved Room tab. Play pauses automatically after ten seconds.',
    object({...scope,roomRevision:digest,command:{enum:commands},approved:flag}),'write execute',
    async({command,roomRevision},_,signal)=>{
      const result=await control({command,roomRevision},AbortSignal.any([lifetime.signal,...(signal?[signal]:[])]))
      await checkGrant()
      return result
    })
  add('inspect_room','Check saved Room identities. Optionally report signed clearance in mm from a consumer-supplied world mesh minimum. The consumer owns the pose and tier mapping.',
    object({...scope,sample:object({roomRevision:digest,actor:text,tier:digest,mesh:text,
      tick:{type:'integer',minimum:0,maximum:2147483647},space:{const:'world-y-up-metres',type:'string'},
      floor:{type:'number',minimum:-100000,maximum:100000},minY:{type:'number',minimum:-100000,maximum:100000}})},
    Object.keys(scope)),'execute',input=>rooms.inspect(input))
  add('propose_room','Preview moving one actor or node in metres. Review the Room hash before apply_bundle.',
    object({...scope,roomRevision:digest,id:text,position:{type:'array',items:{type:'number',minimum:-100000,maximum:100000},minItems:3,maxItems:3}}),
    'execute',input=>rooms.propose(input))
  add('apply_bundle','Apply a retained reviewed preview once and return an inverse preview.',
    object({...scope,token:text,approved:flag}),'write',input=>{
      if(cinematic&&input.token.startsWith('cinematic-'))return cinematic.apply(input)
      if(rooms&&input.token.startsWith('room-'))return rooms.apply(input)
      return proposals().apply(input)
    })
  add('analyze_game','Analyze trusted local game plans and evidence. Benchmark, presets and scenery run trusted .mjs modules. Other commands take JSON. Review provisional requirements before use.',
    object({...scope,command:{enum:['benchmark','limits','compare','audit','draft','compatibility','scenery','presets']},
      file:text,other:text,preset:text,scenario:text,calibration:text,qualified:{type:'boolean'}},[...Object.keys(scope),'command','file']),
    'execute',async ({projectId,revision,...options},_,signal)=>{
      const {analyzeGame}=await import('./game-analysis.mjs')
      return analyzeGame(root,options,signal?AbortSignal.any([signal,lifetime.signal]):lifetime.signal)
    })
  add('run_check','Run an existing game check. Check and typecheck also support background jobs.',
    object({...scope,kind:{enum:['check','typecheck','test','build']},background:{type:'boolean'}},[...Object.keys(scope),'kind']),
    'execute',input=>input.background?jobs.start(input):{kind:input.kind,output:runGate(root,input.kind,projectTools()).slice(-32000)})
  add('job_status','Read the result of a scoped background check.',object({...scope,jobId:text}),'execute',jobs.status)
  add('cancel_job','Cancel a running check in this scoped session.',object({...scope,jobId:text}),'execute',jobs.cancel)
  add('list_scenarios','Read the game-owned development scenarios and their field bounds.',object(scope),'execute',
    (_,context,signal)=>scenarioService(root,{action:'list'},signal?AbortSignal.any([lifetime.signal,signal]):lifetime.signal))
  add('run_scenario','Execute a registered isolated scenario with validated values or replay a named local test.',
    object({...scope,version:digest,name:text,scenario:object({entry:text,seed:{type:'integer',minimum:0,maximum:4294967295},
      values:{type:'object',maxProperties:64},actions:{type:'array',items:text,maxItems:600},expected:{type:'object',maxProperties:64}})},
    [...Object.keys(scope),'version']),'execute',async(input,context,signal)=>{
      if(!!input.name===!!input.scenario)throw Error('Choose one named test or inline scenario.')
      const start=performance.now(),runId=randomUUID()
      const cancel=signal?AbortSignal.any([lifetime.signal,signal]):lifetime.signal
      const data=await scenarioService(root,{...input,action:input.name?'replay':'run'},cancel)
      cancel.throwIfAborted()
      if(runs.size>=12)runs.delete(runs.keys().next().value)
      const run={...data,sessionId,runId,revision:input.revision,elapsedMs:performance.now()-start}
      runs.set(runId,run)
      return run
    })
  add('inspect_run','Inspect the bounded report of a scoped scenario run. Elapsed time includes the development worker.',
    object({...scope,sessionId:text,runId:text}),'execute',input=>{
      const run=runs.get(input.runId)
      if(!run||input.sessionId!==sessionId||run.revision!==input.revision||run.version!==scenarioRevision(root)||
        run.engine!==projectEngine(root).manifest.version)throw Error('Stale or unknown scenario report.')
      return run
    })
  if(output&&playtest)add('playtest','Play a checked production build in fresh Chromium. Supply keys or keys=[] and a synthetic standard pad trace (up to 360 display frames). Capture one local PNG and diagnostics.',
    object({...scope,approved:flag,keys:{type:'array',maxItems:12,items:{enum:['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Enter','Space']}},
      pad:{type:'array',minItems:1,maxItems:64,items:object({
        frames:{type:'integer',minimum:1,maximum:60},
        buttons:{type:'array',maxItems:17,uniqueItems:true,items:{type:'integer',minimum:0,maximum:16}},
        axes:{type:'array',minItems:4,maxItems:4,items:{type:'number',minimum:-1,maximum:1}},
        connected:{type:'boolean'}
      },['frames','buttons'])}},[...Object.keys(scope),'approved','keys']),
    'write execute',async(input,_,cancel)=>{
      if(playing)throw Error('Playback already in progress.')
      validatePad(input.keys,input.pad)
      playing=true
      try{
        const snapshot=new Map()
        const {sha256:buildId}=checkedWebBuild(root,projectTools(),input.revision,snapshot)
        await checkGrant()
        const signal=AbortSignal.any([lifetime.signal,AbortSignal.timeout(60000),...(cancel?[cancel]:[])])
        const {image,diagnostics}=await playtestBuild(snapshot,input.keys,signal,input.pad)
        await scoped(input)
        await checkGrant()
        signal.throwIfAborted()
        verifyOutput()
        const file='play-'+randomUUID()+'.png'
        fs.writeFileSync(path.join(output,file),image,{flag:'wx',mode:0o600})
        return {revision:input.revision,file,buildId,diagnostics,bytes:image.length,sha256:createHash('sha256').update(image).digest('hex')}
      }finally{playing=false}
    })
  if(output)add('package_game','Package a checked build. Bundled targets require the matching host, approved IDE runtime cache and game publisher.',
    object({...scope,target:{enum:deliveryTargets},publisher:text,approved:flag,
      steam:object({app:text,depot:text,branch:text,packageId:text},['app','depot','branch'])},[...Object.keys(scope),'target','approved']),
    'write execute',input=>deliver(root,input,output))
  if(output)add('export_build','Build and write a checked web ZIP in the explicitly granted destination.',object({...scope,approved:flag}),
    'write execute',input=>{
      if(!/^[a-z][a-z0-9-]*$/.test(input.projectId))throw Error('Unsupported project ID.')
      const {bytes:data,sha256}=checkedWebBuild(root,projectTools(),input.revision)
      const file=input.projectId+'-'+sha256.slice(0,12)+'.zip'
      verifyOutput()
      fs.writeFileSync(path.join(output,file),data,{flag:'wx'})
      return {file,sha256,bytes:data.length}
    })
  return {
    close(){lifetime.abort();skills.close();return jobs.close()},
    tools:()=>[...table.values()].map(t=>t.spec),
    async call(name,input,signal){
      lifetime.signal.throwIfAborted()
      await checkGrant()
      const tool=table.get(name)
      if(!tool)throw Error('Unknown tool or missing launch grant.')
      if(JSON.stringify(input).length>128000)throw Error('Split this request.')
      const checked=await tool.validate(input)
      if(checked.issues)throw Error(checked.issues.map(issue=>issue.message).join(', '))
      const perform=async()=>{
        const context=await scoped(input)
        if(tool.spec._meta['maverick/access']!=='read')await checkGrant()
        const workflow=skills.current
        const result=await tool.run(input,context,signal)
        if(JSON.stringify(result).length>256000)throw Error('Result too large. Narrow the query.')
        if((await tool.output(result)).issues)throw Error('Invalid tool response.')
        if(workflow)skills.observe(workflow,name,result)
        return result
      }
      return input.idempotencyKey?once(name,input,perform):perform()
    }
  }
}
