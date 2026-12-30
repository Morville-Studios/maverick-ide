const $=id=>document.getElementById(id)
let view,selected='brief',pending,epoch=0,operation
const dirty=new Map()
const briefFields={brief:'Game brief',audience:'Audience',platform:'Platform',genre:'Genre',style:'Visual style',loop:'Core gameplay loop',constraints:'Constraints',controls:'Player controls',features:'Features · one per line',qa:'Acceptance tests · one per line'}
function field(parent,key,label,value=''){
  const wrapper=document.createElement('label'),input=document.createElement('textarea')
  wrapper.textContent=label
  input.name=key
  input.required=true
  input.value=Array.isArray(value)?value.join('\n'):value
  wrapper.append(input)
  $(parent).append(wrapper)
}
const lines=input=>input.split('\n').map(v=>v.trim()).filter(Boolean)
async function call(data,service="creation"){
  const response=await fetch('/__maverick/ide/'+service,{method:'POST',headers:{'Content-Type':'application/json','X-Maverick-IDE':'1'},body:JSON.stringify(data)})
  const result=await response.json()
  if(!response.ok)throw Error(result.error)
  return result
}
function act(fn){
  return async event=>{
    event?.preventDefault()
    try{await fn()}catch(error){$('status').textContent=error.message}
  }
}
function invalidate(){
  epoch++
  pending=null
  $('apply').hidden=true
  $('preview').textContent=''
}
function current(){return view.state.stages.find(s=>s.id===selected)}
function inputs(){
  const op=$('operation').value,s=current()
  operation=op
  $('fields').replaceChildren()
  if(op==='start'){
    field('fields','scope','Approved scope',s.scope)
    field('fields','budget','Total attempt budget · 1–20',s.budget??3)
  }else if(op==='define'){
    field('fields','title','Stage title',s.title)
    field('fields','checks','Stage checks · one per line',s.checks)
  }else if(['unlock','revise','approve'].includes(op))field('fields','reason','Owner decision and rationale')
  else if(op!=='lock')field('fields','note',op==='evidence'?'Evidence · include test results, artifact or revision':'Note for this change')
}
function render(result){
  if(!result.review)throw Error('Restart the IDE and reopen this project to load the updated review service.')
  clearProposal()
  view=result
  invalidate()
  renderRecords()
  const {state,project}=view
  $('identity').textContent=project.id+' · Maverick '+project.engine+' · project '+project.revision.slice(0,12)+' · content '+project.content.slice(0,12)+' · record '+view.sequence
  $('progress').textContent=state.stages.filter(s=>s.status==='approved').length+' / '+state.stages.length+' approved'
  if(!dirty.has('brief-form')){
  $('brief-form').replaceChildren()
  for(const [key,label] of Object.entries(briefFields))field('brief-form',key,label,state.brief[key]??state[key])
  const button=document.createElement('button')
  button.textContent='Plan brief changes'
  $('brief-form').append(button)
  $('brief').open=!state.brief.brief
  }
  $('stages').replaceChildren()
  for(const s of state.stages){
    const item=document.createElement('button'),meta=document.createElement('small')
    item.textContent=s.title
    meta.textContent=s.status+(s.locked?' · locked':'')
    item.append(meta)
    item.setAttribute('aria-current',String(s.id===selected))
    item.onclick=()=>{if(discard('stage-form')){selected=s.id;render(view)}}
    $('stages').append(item)
  }
  const stage=current()
  $('title').textContent=stage.title
  $('metadata').textContent='Requires '+(stage.requires.join(', ')||'no earlier approval')+' · attempts '+stage.attempts+' · '+stage.status
  $('record').replaceChildren()
  if(stage.board){
    const linked=document.createElement('pre')
    linked.textContent=JSON.stringify(stage.board,null,2)
    $('record').append(linked)
  }
  for(const value of [stage.scope,...(stage.checks??[]),...stage.evidence.map(e=>e.at+' · '+(e.project?.content?.slice(0,12)??'legacy')+' · '+e.note),stage.note,stage.decision&&'Last decision · '+(stage.reviewedProject?.content?.slice(0,12)??'legacy')+' · '+stage.decision]){
    if(!value)continue
    const p=document.createElement('p')
    p.textContent=value
    $('record').append(p)
  }
  if(dirty.has('stage-form'))return
  $('operation').value=stage.locked?'unlock':stage.status==='active'?'evidence':stage.status==='needs review'?'approve':'start'
  inputs()
}
async function plan(change){
  invalidate()
  const form=({creativeReview:'creative-form',asset:'license',style:'style-form',measurement:'measurement',brief:'brief-form',issue:'issue',triage:null,approveAsset:null,retireAsset:null})[change.operation]
  const id=form===undefined?'stage-form':form
  const stamp=epoch
  const request={...change,projectId:view.project.id,revision:view.project.revision,version:view.version}
  const result=await call({...request,mode:'plan'})
  if(epoch!==stamp)return
  pending={request,id,stamp:dirty.get(id)}
  $('preview').textContent=JSON.stringify(request,null,2)
  $('apply').hidden=false
  $('status').textContent='Review '+result.receipt.operation+' before applying.'
  $('apply').focus()
}
$('brief-form').onsubmit=act(()=>{
  const {features,qa,...brief}=Object.fromEntries(new FormData($('brief-form')))
  return plan({operation:'brief',brief,features:lines(features),qa:lines(qa)})
})
$('stage-form').onsubmit=act(()=>{
  const data=Object.fromEntries(new FormData($('stage-form')))
  if(data.budget)data.budget=Number(data.budget)
  if(data.checks)data.checks=lines(data.checks)
  return plan({operation:$('operation').value,stage:selected,...data})
})
function discard(id){
  if(dirty.has(id)&&!confirm('Discard unsaved changes in this form?'))return false
  dirty.delete(id)
  invalidate()
  return true
}
$('operation').onchange=()=>{if(discard('stage-form'))inputs();else $('operation').value=operation}
$('apply').onclick=act(async()=>{
  if(!pending)return
  const {request,id,stamp}=pending
  invalidate()
  const next=await call({...request,mode:'act',approved:true})
  if(stamp===dirty.get(id))dirty.delete(id)
  render(next)
  $('status').textContent='Recorded '+next.last.operation+' · '+next.last.at
})
document.addEventListener('input',({target})=>{
  invalidate()
  if(target.form&&target!==$('operation'))dirty.set(target.form.id,epoch)
})
window.addEventListener('beforeunload',event=>{if(dirty.size){event.preventDefault();event.returnValue=''}})
$('ask').onclick=act(async()=>{
  if(dirty.size&&!confirm('Discard unsaved plan changes and reload?'))return
  invalidate()
  const stamp=epoch,result=await call({mode:'ask'})
  if(epoch!==stamp)return
  dirty.clear()
  $('proposal').reset()
  $('kind').onchange()
  render(result)
  $('status').textContent='Reading the current plan.'
})

const assetFields={source:'Source or creator',rights:'Rights and license',contentRevision:'Content revision',provider:'Tool or provider',cost:'Cost and approval reference',rig:'Rig',materials:'Materials',lod:'LOD tiers'}
let inspected
$('measurement').onsubmit=act(()=>{
  const fields=Object.fromEntries(new FormData($('measurement')))
  return plan({operation:'measurement',...fields,worn:fields.worn==='on'})
})
const devices=$('measurement').elements
function updateDevice(){
  const headset=devices.device.value==='headset'
  $('worn-label').hidden=devices.worn.disabled=!headset
  devices.worn.required=headset
  if(!headset)devices.worn.checked=false
}
devices.device.onchange=updateDevice
function showSessions(records){
  const groups=new Map(),select=$('observation-set')
  select.replaceChildren()
  for(const m of [...records].reverse()){
    if(m.actor!=='owner'||!m.report||!m.actions||!m.project?.content||m.device==='headset'&&!m.worn)continue
    const key=JSON.stringify([m.project.content,m.device,m.hardware,m.build,m.scene,m.actions])
    if(!groups.has(key)){
      const label=m.project.content===view.project.content?'Current':'Historical'
      select.add(new Option([label,m.project.content.slice(0,12),m.device,m.build+' on '+m.hardware,m.scene,m.actions].join(' · '),key))
      groups.set(key,[])
    }
    groups.get(key).push(m)
  }
  const {pcSessions,wornSessions}=view.review
  $('device-status').textContent='Current content · PC '+(pcSessions||'unmeasured')+' · worn headset '+(wornSessions||'unmeasured')
  select.disabled=!groups.size
  $('measurements').textContent=JSON.stringify(records,null,2)
  select.onchange=()=>{
    const group=groups.get(select.value)??[],body=$('coverage').tBodies[0]
    body.replaceChildren()
    let count=0
    for(const profile of ['performance','balanced','quality']){
      const row=body.insertRow()
      row.insertCell().textContent=profile
      for(const resolution of ['low','medium','high']){
        const m=group.find(r=>r.profile===profile&&r.resolution===resolution),cell=row.insertCell()
        cell.dataset.tested=String(Boolean(m))
        cell.textContent=m?m.report:'unmeasured'
        if(m)count++
      }
    }
    $('coverage-status').textContent=count+' / 9 observed for this selection. Earlier incomplete records remain in history.'
  }
  select.onchange()
}
function renderRecords(){
  const records=view.state.measurements??[]
  const review=view.state.creativeReview
  const current=view.review.creative!=='historical'
  $('creative-status').textContent=!review?'Awaiting creative review':(current?'Current':'Historical')+' · '+review.decision+' · '+review.reviewer
  $('creative-history').textContent=JSON.stringify(review??null,null,2)
  if(!dirty.has('creative-form'))$('creative-form').reset()
  if(!dirty.has('measurement'))$('measurement').reset()
  updateDevice()
  showSessions(records)
  const outstanding=view.review.distributionPending
  $('distribution').textContent='Indexed assets without distribution approval · '+(outstanding.join(', ')||'none')+'. Check the exported files separately.'
  if(!dirty.has("style-form"))for(const input of $('style-form').elements)if(input.name)input.value=view.state.style?.[input.name]??''
  if(!dirty.has('license')){
  $('asset').replaceChildren(...view.available.map(a=>new Option(a.expected?a.key.slice(0,a.key.indexOf(':')+13)+' · '+a.uses.map(u=>u.actor??u.actors.join(', ')).join(', '):a.key,a.key)))
  $('inspect').disabled=!view.available.length
  clearFile()
  }
  if(!dirty.has('issue'))$('issue').reset()
  $('retire-records').replaceChildren()
  for(const asset of view.state.assets.filter(a=>!view.available.some(item=>item.key===a.key))){
    const button=document.createElement('button')
    button.textContent='Retire unused record '+asset.key
    button.onclick=act(async()=>{
      const reason=prompt('Why is this asset no longer in the game?')
      if(reason)return plan({operation:'retireAsset',key:asset.key,sha256:asset.sha256,reason})
    })
    $('retire-records').append(button)
  }
  $('rights').textContent=(view.missingRights?.length?'Missing asset rights · '+view.missingRights.join(', ')+'\n':'')+(view.invalidAssets?.length?'Changed assets · '+view.invalidAssets.join(', ')+'\n':'')+JSON.stringify(view.state.assets,null,2)
  const pendingRights=view.state.assets.filter(a=>!a.approval&&!a.status)
  $('pending-rights').textContent=pendingRights.length?
    'Awaiting owner approval · '+pendingRights.map(a=>a.key).join(', '):''
  $('issues').replaceChildren()
  for(const issue of view.state.issues){
    const details=document.createElement('details'),summary=document.createElement('summary'),data=document.createElement('pre')
    summary.textContent='#'+issue.id+' · '+issue.severity+' · '+issue.status+' · '+issue.location
    data.textContent=JSON.stringify(issue,null,2)
    details.append(summary,data)
    const next={candidate:['accepted','declined'],accepted:['retest'],retest:['verified','retry'],retry:['retest']}
    for(const status of next[issue.status]??[]){
      const button=document.createElement('button')
      button.textContent=status
      button.onclick=act(()=>{
        const note=prompt('Record your decision or attach test evidence.')
        if(note)return plan({operation:'triage',id:issue.id,status,note})
      })
      details.append(button)
    }
    $('issues').append(details)
  }
}
function clearFile(){
  inspected=null
  $('license').hidden=true
  $('hash').textContent=''
}
$('asset').onchange=()=>{if(discard('license'))clearFile();else $('asset').value=inspected.key}
$('inspect').onclick=act(async()=>{
  if(!discard('license'))return
  const stamp=epoch,key=$('asset').value
  const file=await call({mode:'ask',asset:key})
  if(epoch!==stamp||key!==$('asset').value)return
  inspected=file
  $('hash').textContent=file.file+' · '+file.sha256+(file.uses?' · '+JSON.stringify(file.uses):'')
  const saved=view.state.assets.find(a=>a.key===key)
  $('license').hidden=false
  $('license').replaceChildren()
  for(const [name,label] of Object.entries(assetFields))field('license',name,label,saved?.[name])
  const button=document.createElement('button')
  button.textContent='Plan provenance update'
  $('license').append(button)
  if(saved?.sha256===file.sha256&&!saved.status){
    for(const scope of ['local','distribution']){
    const approve=document.createElement('button')
    approve.type='button'
    approve.textContent='Review '+scope+' use'
    approve.onclick=act(()=>{
      if(dirty.has('license'))throw Error('Save the provenance update first.')
      const reason=prompt('How were rights and use verified for this version?')
      if(!reason)return
      const change={operation:'approveAsset',key,sha256:file.sha256,scope,reason}
      if(scope==='distribution'){
        change.evidence=prompt('Rights holder grant reference and permitted channels?')
        if(!change.evidence)return
        change.attribution=prompt('Required credit or documented exemption?')
        if(!change.attribution)return
      }
      return plan(change)
    })
    $('license').append(approve)
    }
  }else if(saved)$('hash').textContent+=' · Content changed. Recheck rights.'
})
for(const [id,operation] of [['creative-form','creativeReview'],['style-form','style'],['issue','issue'],['license','asset']]){
  $(id).onsubmit=act(()=>plan({operation,...(operation==='asset'?inspected:{}),...Object.fromEntries(new FormData($(id)))}))
}

let proposal
function clearProposal(){
  proposal=null
  $('commit-change').hidden=true
  $('diff').textContent=''
}
function showProposal(next){
  proposal=next
  $('diff').textContent=JSON.stringify(next,null,2)
  $('commit-change').hidden=false
  $('commit-change').textContent=next.operation==='undo'?'Apply inverse change':'Apply reviewed change'
}
$('kind').onchange=()=>{
  $('move').hidden=$('kind').value!=='translate'
  $('code').hidden=!$('move').hidden
}
$('proposal').oninput=clearProposal
$('proposal').onsubmit=act(async()=>{
  const data=Object.fromEntries(new FormData($('proposal')))
  clearProposal()
  invalidate()
  const stamp=epoch
  const result=await call({...data,operation:$('kind').value,names:lines(data.names),dx:Number(data.dx),dy:Number(data.dy),
    projectId:view.project.id,revision:view.project.revision},'review')
  if(epoch===stamp)showProposal(result)
})
$('commit-change').onclick=act(async()=>{
  if(!proposal||!confirm('Apply the exact change to '+proposal.file+'?'))return
  const stamp=dirty.get("proposal")
  const {token,revision,projectId}=proposal
  clearProposal()
  const result=await call({operation:'apply',approved:true,token,revision,projectId},'review')
  invalidate()
  render(await call({mode:'ask'}))
  if(stamp===dirty.get('proposal')){
    dirty.delete('proposal')
    showProposal(result.undo)
  }
  $('status').textContent='Applied. Reopen the Studio to load the saved change.'
})
$('ask').click()
