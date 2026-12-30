import {request} from './hub-client.js'

const byId=id=>document.getElementById('analysis-'+id)
const checks={
  benchmark:['bench.mjs','Export a default BenchmarkPlan. Use ordinary play for requirements. Single scenarios and debug runs are diagnostic only.'],
  presets:['bench.mjs','Run the same plan for two distinct presets. Each scenario needs a clean start, raw evidence and independent Device Score calibration. Drafts require review even on qualified timing runners.'],
  draft:['evidence.json','Use the evidence download from a paired run. Mixed builds, missing calibration and incomplete scenarios cannot yield requirements.'],
  compatibility:['before.json','Select two paired evidence files with matching calibration. The second can include profiles with local labels and scores.'],
  limits:['report.json','Select one scenario report. Timing limits need a qualified runner.'],
  compare:['before.json','Select two scenario reports with the same fixture, profile, preset, seed and tick rate. Change only the game or the engine.'],
  scenery:['scenery.mjs','Export a default Three.js scenery group. Inspect eligible batches without changing the scene.'],
  audit:['audit.json','Supply a report, scenes with allocation identities and optional sources with explicit roles. Review suspected runtime duplicates before removing code.']
}
function add(parent,tag,text){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  parent.append(node)
  return node
}
function table(parent,columns,rows){
  const grid=add(parent,'table')
  const head=add(grid,'tr')
  for(const title of columns)add(head,'th',title)
  for(const row of rows){
    const tr=add(grid,'tr')
    for(const value of row)add(tr,'td',value??'Unavailable')
  }
}
function download(parent,name,value){
  const button=add(parent,'button','Download '+name)
  button.onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}))
    link.download=name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
}
function reportView(parent,report){
  const details=add(parent,'details')
  const {profile,scenario,preset,outcome,samples}=report
  add(details,'summary',[preset,scenario,outcome,samples+' samples'].join(' · '))
  add(details,'p',profile.mode+' · '+profile.backend+' · '+profile.width+' × '+profile.height+' · '+profile.hz+' Hz')
  table(details,['Metric','Measured','Limit','Unit'],Object.entries(report.metrics).map(([key,m])=>[
    key,m.value??m.reason,report.limits[key]??'—',m.unit]))
  table(details,['Resource','Grade','Confidence','Evidence needed'],Object.entries(report.resources).map(([key,r])=>[
    key,r.grade,r.confidence,r.reason??'—']))
  download(details,'report.json',report)
  return details
}
function present({command,engine,result,ok,qualified}){
  const output=byId('result')
  const state=[ok?'Check finished':'Review required','Maverick '+engine]
  if(['benchmark','presets','limits','audit'].includes(command))
    state.push(qualified?'Timing runner confirmed by operator':'Timing runner unqualified')
  if(result.provisional)state.push('Provisional · review before publishing')
  byId('status').textContent=state.join(' · ')
  if(result.complete===false)add(output,'p','Coverage or checks incomplete. This run cannot establish a whole-game grade.')
  for(const failure of result.failures??[])add(output,'p',failure)
  const reports=result.evidence?[...result.evidence.minimum,...result.evidence.recommended]:
    result.reports??(result.report?[result.report]:[])
  for(const [index,report] of reports.entries())reportView(output,report).open=index===0
  if(result.evidence)download(output,'evidence.json',result.evidence)
  const draft=command==='draft'?result:result.draft
  if(draft?.ratings){
    add(output,'h3','Provisional requirements')
    table(output,['Resource','Minimum','Limiting scene','Recommended','Limiting scene'],
      Object.keys(draft.ratings.minimum).map(k=>[k,draft.ratings.minimum[k],draft.limiting.minimum[k],
        draft.ratings.recommended[k],draft.limiting.recommended[k]]))
    download(output,'requirements-draft.json',draft.requirements)
  }
  if(result.findings){
    add(output,'h3',result.findings.length+' review suggestions')
    for(const finding of result.findings){
      add(output,'strong',finding.location+' · '+finding.kind)
      add(output,'p',finding.evidence+' — '+finding.recommendation)
    }
  }
  if(result.scenery)add(output,'p',result.scenery.groups.length+' eligible groups · '+result.scenery.excluded.length+' excluded objects')
  if(result.deltas){
    add(output,'p',result.usable?'Changed variable · '+result.change:'Unusable comparison · '+result.change)
    table(output,['Metric','Delta','Unit','Change (%)'],result.deltas.map(d=>[d.metric,d.delta,d.unit,d.percent]))
  }
  if(result.changes){
    add(output,'p',result.changes.length+' raised requirements across supplied evidence')
    table(output,['Tier','Resource','Before','After','Scenario','Affected profiles'],result.changes.map(c=>[
      c.tier,c.resource,c.from,c.to,c.scenario,c.affected.join(', ')||'None identified']))
  }
  if(!reports.length)download(output,command+'.json',result)
  const raw=add(output,'details')
  add(raw,'summary','Full engine result')
  add(raw,'pre',JSON.stringify(result,null,2))
}
export function setupAnalysis(current){
  const form=byId('form'),fields=form.elements
  let running
  function configure(){
    const command=fields.command.value
    const pair=command==='presets'
    fields.file.placeholder=checks[command][0]
    byId('help').textContent=checks[command][1]
    byId('other').textContent=pair?'Recommended preset':'After file'
    byId('preset').textContent=pair?'Minimum preset':'Preset'
    fields.other.placeholder=pair?'quality-high':'after.json'
    const show={preset:pair||command==='benchmark',other:pair||['compare','compatibility'].includes(command),
      calibration:pair,scenario:command==='benchmark',qualified:pair||['benchmark','limits','audit'].includes(command)}
    for(const [name,visible] of Object.entries(show)){
      fields[name].disabled=!visible
      fields[name].parentElement.hidden=!visible
    }
  }
  function clear(){
    byId('result').replaceChildren()
    byId('status').textContent=''
  }
  fields.command.onchange=()=>{form.elements.other.value='';fields.file.value='';fields.qualified.checked=false;configure();clear()}
  byId('stop').onclick=()=>running?.abort()
  form.onsubmit=async event=>{
    event.preventDefault()
    const active=current()
    if(!active||running)return
    const options=Object.fromEntries(new FormData(form))
    options.qualified=options.qualified==='on'
    if(!confirm('Run '+options.command+' with the trusted game package and '+options.file+'? Project modules can run code with your user permissions.'))return
    clear()
    running=new AbortController()
    for(const field of fields)field.disabled=field!==byId('stop')
    byId('stop').hidden=false
    byId('status').textContent='Checking '+active.id+'…'
    try{
      const response=await request('analysis',{root:active.root,session:active.session,trust:true,options},running.signal)
      if(active===current())present(response)
    }catch(error){
      if(active===current())byId('status').textContent=running.signal.aborted?'Cancelled.':error.message
    }finally{
      running=null
      byId('stop').hidden=true
      for(const field of fields)field.disabled=false
      configure()
    }
  }
  return ()=>{running?.abort();form.reset();configure();clear()}
}
