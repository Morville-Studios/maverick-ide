import {request} from './hub-client.js'
import {setupAnalysis} from './game-analysis.js'
const $=id=>document.getElementById(id)
let selected,previous,active,ticket
const resetAnalysis=setupAnalysis(()=>active)
function act(fn){
  return async event=>{
    event.preventDefault()
    $('status').textContent=''
    try{await fn()}catch(error){$('status').textContent=error.message}
  }
}
function clear(){
  $('files').hidden=true
  selected=null
  $('actions').hidden=true
  $('details').textContent=previous?'Enter the new location and inspect it.':'Inspect the folder before opening.'
}
async function inspect(){
  clear()
  const input=$('path').value
  const project=await request('inspect',{root:input})
  if(input!==$('path').value)return
  selected=project
  $('path').value=project.root
  $('details').textContent=[project.id+' · schema '+project.schema,project.root,
    'Maverick '+project.pin+' · lock '+(project.locked??'absent')+' · installed '+(project.installed??'absent')+' · IDE target '+project.target,
    project.status,project.ready?'Opening runs project code with your user permissions.':'Review the package and run npm install in the trusted game folder, then inspect again.'].join('\n')
  $('manage').disabled=!!active
  $('open').disabled=!project.ready||!!active
  $('relink').hidden=!previous
  $('actions').hidden=false
}
function element(parent,tag,text,handler){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  if(handler)node.onclick=act(handler)
  parent.append(node)
  return node
}
async function refresh(){
  const data=await request('list')
  active=data.active
  resetAnalysis()
  $('current').hidden=!active
  $('editor').removeAttribute('href')
  $('lease').textContent=''
  if(active){
    $('lease').textContent='--project "'+active.root+'" --hub '+location.origin+' --session '+active.session
    $('active').textContent=active.id+' · Maverick '+active.pin+'\n'+active.root
    $('editor').href=active.url
  }
  $('items').replaceChildren()
  if(!data.items.length)$('items').textContent='No recent projects yet.'
  for(const item of data.items){
    const row=element($('items'),'article'),label=element(row,'div')
    element(label,'strong',item.id)
    element(label,'small',item.root)
    element(label,'small','Maverick '+item.pin+' · '+item.status)
    element(row,'button','Inspect',async()=>{
      previous=null
      $('path').value=item.root
      $('path').focus()
      await inspect()
    })
    element(row,'button','Relink',()=>{
      previous=item.root
      clear()
      $('path').value=''
      $('path').focus()
    })
    element(row,'button','Remove',async()=>{
      await request('forget',{root:item.root})
      previous=null
      clear()
      await refresh()
    })
  }
}
$('path').oninput=clear
$('select').onsubmit=act(inspect)
$('open').onclick=act(async()=>{
  await request('open',{...selected,trust:true})
  previous=null
  clear()
  await refresh()
  $('editor').focus()
})
$('relink').onclick=act(async()=>{
  await request('relink',{...selected,previous})
  previous=null
  clear()
  await refresh()
})
$('close').onclick=act(async()=>{
  const {active:current}=await request('list')
  if(!current||current.session!==active.session)throw Error('Session changed. Refresh the hub.')
  const open=current.tabs.length?'Open Studio tabs · '+current.tabs.join(', ')+'\nUnsaved edits may be lost. Cancel to save them first.\n':'Save your edits and close editor tabs first.\n'
  if(!confirm(open+'Stop this project and its preview server?\n'+active.root))return
  await request('close',{session:current.session,confirmation:JSON.stringify(current.tabs)})
  clear()
  await refresh()
})
refresh().catch(error=>$('status').textContent=error.message)
function operation(){
  const mode=$('operation').value
  $('destination').hidden=['rename','trash'].includes(mode)
  $('name').hidden=!['saveAs','rename'].includes(mode)
  $('name').placeholder=mode==='rename'?'New folder name':'New project ID'
  $('explain').textContent={
    saveAs:'Copy with a new project ID and separate generated save and graphics keys.',
    migrate:'Apply the reviewed package and lock changes in an empty folder. Keep project tools and the original folder unchanged. Run npm ci and test the copy.',
    backup:'Copy the current source and preserve the project ID.',
    restore:'Select the backup as the source. Restore to an empty folder with its original ID.',
    rename:'Move the whole folder, including Git history and local dependencies. Keep the project ID.',
    trash:'Move the entire folder, including hidden files, to a recoverable sibling folder. No permanent erase.'
  }[mode]
}
$('operation').onchange=operation
$('manage').onclick=act(async()=>{
  const source=selected
  const result=await request('review',source)
  if(selected!==source)return
  const m=result.migration
  $('migrate').disabled=!!m.reason
  $('migration').textContent=[m.reason??('package.json · '+m.kind+' · '+m.from+' → '+m.to+'\npackage-lock.json · root and installed record → '+m.resolved+'\n'+m.integrity),
    'Generated files remain unchanged. First differing lines compared with default wizard settings follow.',
    ...m.tools.map(diff=>diff.key+' · line '+diff.line+'\n− '+diff.before+'\n+ '+diff.after)].join('\n')
  ticket=result.ticket
  $('files').hidden=false
  $('scope').textContent=source.root+'\n'+result.count+' source entries · '+result.bytes.toLocaleString()+' bytes'
  $('destination').value=''
  $('name').value=''
  $('operation').value='saveAs'
  operation()
})
$('change').onsubmit=act(async()=>{
  const mode=$('operation').value
  const destination=$('destination').value,name=$('name').value
  let confirmation
  if(mode==='migrate'){
    const phrase='MIGRATE '+selected.id+' '+selected.target
    confirmation=prompt('Apply the package and lockfile migration to '+destination+'? Type '+phrase)
    if(confirmation===null)return
  }else if(mode==='trash'){
    const phrase='DELETE '+selected.root
    confirmation=prompt('Move the entire project to local trash, including hidden files and Git history? Type the following to confirm.\n'+phrase)
    if(confirmation===null)return
  }else if(!confirm($('explain').textContent+'\n'+selected.root+'\n→ '+(mode==='rename'?name:destination)))return
  const data={...selected,ticket,destination,name,confirmation}
  $('files').hidden=true
  const result=await request(mode,data)
  clear()
  previous=null
  $('path').value=result.root
  $('status').textContent=(mode==='trash'?'Project moved. Inspect and rename this folder to recover it. ':'Finished. ')+result.root
  await refresh()
})
const delivery=$('delivery').elements
delivery.target.onchange=()=>{
  const target=delivery.target.value
  const legacy=target==='windows'||target==='linux'
  delivery.publisher.hidden=!legacy&&!target.includes('-')
  $('steam').disabled=!legacy
  if(!legacy){$('steam').checked=false;$('depot').hidden=true}
}
delivery.target.onchange()
$('steam').onchange=()=>{$('depot').hidden=!$('steam').checked}
$('delivery').onsubmit=act(async()=>{
  const {target,output,publisher,app,depot,branch,packageId}=Object.fromEntries(new FormData($('delivery')))
  const steam=$('steam').checked?{app,depot,branch,packageId:packageId||undefined}:undefined
  if(!confirm('Run the trusted game build and package '+target+' locally?\n'+selected.root+'\n→ '+output))return
  $('files').hidden=true
  $('status').textContent='Checking and building…'
  const result=await request('deliver',{...selected,ticket,target,publisher:publisher.trim()||undefined,destination:output,steam,trust:true})
  const {creative,pendingRights,untrackedModels,missingModels}=result.summary
  $('status').textContent='Created '+result.name+' in '+output+'. '+result.requirements.join(', ')+
    '. Creative review · '+creative+'. Indexed assets awaiting distribution approval · '+pendingRights+
    '. Untracked GLBs · '+untrackedModels+'. Expected models absent · '+missingModels+
    '. Local build only. Check delivery.json before distribution.'
})
