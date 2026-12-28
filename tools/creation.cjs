'use strict'
const {assets,fingerprint,records}=require('./creation-records.cjs')
const fs=require('node:fs')
const path=require('node:path')
const {randomUUID,createHash}=require('node:crypto')
const digest=data=>createHash('sha256').update(data).digest('hex')
const fields=['brief','audience','platform','genre','style','loop','constraints','controls']
const stages=[
  ['brief','Creative brief',[]],
  ['graybox','Playable gray-box',['brief']],
  ['assets','Art and licensed assets',['graybox']],
  ['implementation','Gameplay and presentation',['graybox']],
  ['verification','Playtest and corrections',['implementation','assets']],
  ['delivery','Standalone delivery',['verification']]
]
function text(value,max=4000){
  if(typeof value!=='string'||value.length>max||!value.trim())throw Error('Enter a nonempty value up to '+max+' characters.')
  return value.trim()
}
function list(values){
  if(!Array.isArray(values)||!values.length||values.length>100)throw Error('Provide 1–100 checks.')
  return values.map(item=>text(item,500))
}
function checkDir(dir){
  if(!fs.existsSync(dir))return
  if(!fs.lstatSync(dir).isDirectory()||path.relative(dir,fs.realpathSync(dir)))throw Error('Expected a local creation history directory.')
}
function context(root){
  const read=relative=>{
    const file=path.join(root,relative)
    if(path.relative(file,fs.realpathSync(file)))throw Error('Unexpected external project file.')
    return fs.readFileSync(file)
  }
  const index=read('maverick.project.json')
  const id=JSON.parse(index).projectId
  const engine=JSON.parse(read('node_modules/@morvillestudios/maverick/package.json')).version
  return {id,engine,revision:digest(index)}
}
function initial(){
  return {schema:1,brief:{},features:[],qa:[],assets:[],issues:[],
    stages:stages.map(([id,title,requires])=>({id,title,requires,status:'not started',locked:false,attempts:0,evidence:[]}))}
}
function readState(root){
  const parent=path.join(root,'.maverick-ide'),dir=path.join(parent,'history')
  checkDir(parent)
  checkDir(dir)
  const files=fs.existsSync(dir)?fs.readdirSync(dir).filter(name=>/^\d{9}\.json$/.test(name)).sort():[]
  const project=context(root)
  const last=files.at(-1)
  if(!last)return {dir,sequence:0,project,version:'new',state:initial()}
  if(Number(last.slice(0,9))!==files.length)throw Error('Incomplete creation history.')
  const file=path.join(dir,last)
  if(!fs.lstatSync(file).isFile())throw Error('Invalid history record.')
  const raw=fs.readFileSync(file)
  const record=JSON.parse(raw)
  if(record.state?.schema!==1)throw Error('Unknown creation ledger schema.')
  return {dir,sequence:files.length,project,version:digest(raw),state:record.state,last:record.receipt}
}
function change(state,input,receipt){
  const {operation}=input
  if(operation==='brief'){
    if(state.stages[0].locked||state.stages[0].status==='approved')throw Error('Brief is locked.')
    state.brief=Object.fromEntries(fields.map(k=>[k,text(input.brief?.[k])]))
    state.features=list(input.features)
    state.qa=list(input.qa)
    return
  }
  const stage=state.stages.find(s=>s.id===input.stage)
  if(!stage)throw Error('Unknown stage.')
  receipt.stage=stage.id
  if(operation==='unlock'){
    if(!stage.locked)throw Error('Stage is already unlocked.')
    receipt.reason=text(input.reason)
    stage.locked=false
    return
  }
  if(stage.locked)throw Error('Stage is locked.')
  if(operation==='lock')stage.locked=true
  else if(operation==='revise'){
    if(state.stages.some(s=>s.requires.includes(stage.id)&&s.status!=='not started'))throw Error('Revisit dependent stages first.')
    receipt.reason=text(input.reason)
    stage.status='not started'
    stage.evidence=[]
    delete stage.decision
    delete stage.scope
  }else if(operation==='define'){
    if(stage.status!=='not started')throw Error('Revise the stage before editing its definition.')
    stage.title=text(input.title,120)
    stage.checks=list(input.checks)
  }else if(operation==='start'){
    if(!state.brief.brief)throw Error('Save the brief first.')
    if(!['not started','blocked','paused','cancelled'].includes(stage.status))throw Error('This stage cannot start.')
    if(stage.requires.some(id=>state.stages.find(s=>s.id===id)?.status!=='approved'))throw Error('Approve prerequisite stages first.')
    const budget=input.budget
    if(!Number.isInteger(budget)||budget<1||budget>20)throw Error('Set a budget of 1–20 attempts.')
    stage.scope=text(input.scope)
    stage.budget=budget
    stage.attempts++
    if(stage.attempts>budget)throw Error('Attempt budget exhausted. Review the failure and approve a larger budget.')
    stage.status='active'
  }else if(operation==='evidence'){
    if(stage.status!=='active')throw Error('Start this stage first.')
    stage.evidence.push({...receipt,note:text(input.note)})
  }else if(['pause','cancel','block','review'].includes(operation)){
    if(stage.status!=='active'&&!(operation==='block'&&stage.status==='needs review'))throw Error('Stage is not active.')
    if(operation==='review'&&!stage.evidence.length)throw Error('Attach evidence before review.')
    stage.status={pause:'paused',cancel:'cancelled',block:'blocked',review:'needs review'}[operation]
    stage.note=text(input.note)
  }else if(operation==='approve'){
    if(stage.status!=='needs review')throw Error('Request review before approval.')
    if(stage.requires.some(id=>state.stages.find(s=>s.id===id)?.status!=='approved'))
      throw Error('Reapprove prerequisite stages first.')
    if(['assets','verification','delivery'].includes(stage.id)&&state.assets.some(asset=>!asset.approval))
      throw Error('Approve the current rights for each tracked asset first.')
    stage.decision=text(input.reason)
    stage.status='approved'
    stage.locked=true
  }else throw Error('Unknown stage operation.')
  stage.updated=receipt.at
}
function creation(root,input,{owner=true,board}={}){
  const {dir,sequence,project,version,state,last}=readState(root)
  const available=assets(root)
  const missingRights=available.filter(a=>(a.expected||a.required)&&!state.assets.some(record=>record.key===a.key)).map(a=>a.key)
  const invalidAssets=[]
  for(const entry of state.assets){
    let matches=false
    try{matches=fingerprint(root,entry.key,available).sha256===entry.sha256}catch{ /* Missing assets also need review. */ }
    if(!matches||entry.status){
      invalidAssets.push(entry.key)
      delete entry.approval
      entry.status='File changed or missing. Review rights again.'
    }
  }
  if(invalidAssets.length||missingRights.length){
    for(const stage of state.stages.filter(s=>['assets','verification','delivery'].includes(s.id))){
      if(stage.status==='approved')stage.status='needs review'
      stage.locked=false
    }
    if(input.operation==='approve'&&(invalidAssets.length||['assets','verification','delivery'].includes(input.stage)))throw Error('Changed asset records require review before approval.')
  }
  const view={sequence,project,version,state,last,invalidAssets,missingRights}
  if(input.mode==='ask'){
    if(input.asset)return fingerprint(root,input.asset,available)
    return {...view,available}
  }
  if(input.version!==version||input.revision!==project.revision||input.projectId!==project.id)
    throw Error('Stale plan or project revision. Reload and review.')
  if(!owner&&['unlock','approve','start','revise','lock'].includes(input.operation))throw Error('Human decision required.')
  const receipt={at:new Date().toISOString(),project,operation:input.operation,actor:owner?'owner':'agent'}
  if(['link','attach'].includes(input.operation)){
    if(!owner||!['plan','act'].includes(input.mode)||input.mode==='act'&&input.approved!==true)throw Error('Human decision required.')
    const stage=state.stages.find(s=>s.id===input.stage)
    if(!stage)throw Error('Unknown stage.')
    receipt.stage=stage.id
    require('./board-fixture.cjs').sync(stage,input,receipt,board)
  }else if(['asset','approveAsset','retireAsset','style','measurement','issue','triage'].includes(input.operation)){
    if(!owner&&['approveAsset','retireAsset','measurement','triage'].includes(input.operation))throw Error('Human decision required.')
    records(root,state,input,receipt,text)
    if(['asset','style'].includes(input.operation)){
      for(const stage of state.stages){
        if(!['assets','verification','delivery'].includes(stage.id)||stage.status!=='approved')continue
        stage.status='needs review'
        stage.locked=false
      }
    }
  }else change(state,input,receipt)
  view.available=available
  if(input.mode==='plan')return {...view,preview:true,receipt}
  if(input.mode!=='act'||input.approved!==true)throw Error('Review and approve the change before applying.')
  const raw=JSON.stringify({previous:version,receipt,state},null,2)+'\n'
  if(Buffer.byteLength(raw)>2*1024*1024)throw Error('Plan exceeds size limit.')
  fs.mkdirSync(dir,{recursive:true})
  checkDir(dir)
  const tmp=path.join(dir,randomUUID()+'.tmp')
  const file=path.join(dir,String(sequence+1).padStart(9,'0')+'.json')
  // An exclusive claim and same-directory rename also work on drives without hard links.
  const claim=file+'.pending'
  fs.writeFileSync(claim,JSON.stringify({version,at:receipt.at}),{flag:'wx',mode:0o600})
  try{
    fs.writeFileSync(tmp,raw,{flag:'wx',mode:0o600,flush:true})
    const current=readState(root)
    if(current.version!==version||current.project.revision!==project.revision)throw Error('Stale project revision.')
    if(fs.existsSync(file))throw Error('Stale history sequence.')
    fs.renameSync(tmp,file)
  }finally{
    if(fs.existsSync(tmp))fs.unlinkSync(tmp)
    fs.unlinkSync(claim)
  }
  return creation(root,{mode:'ask'})
}
module.exports={creation}
