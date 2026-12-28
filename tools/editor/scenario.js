const $=id=>document.getElementById(id)
let view,tick=0,generation=0,lastRun
function action(fn){
  return async()=>{
    const id=++generation
    try{await fn(id)}catch(error){if(id===generation)$('status').textContent=error.message}
  }
}
async function call(action,data={}){
  const body={projectId:view?.projectId,version:view?.version,action,...data}
  const response=await fetch('/__maverick/ide/scenario',{method:'POST',headers:{'Content-Type':'application/json','X-Maverick-IDE':'1'},body:JSON.stringify(body)})
  const result=await response.json()
  if(!response.ok)throw Error(result.error)
  return result
}
function options(el,values){el.replaceChildren(...values.map(value=>new Option(value,value)))}
$('load').onclick=action(async id=>{
  const result=await call('list')
  if(id!==generation)return
  view=result
  lastRun=undefined
  $('download').disabled=true
  $('state').textContent=$('log').textContent=$('sequence').value=$('name').value=''
  $('expected').value='{}'
  const {contract}=view
  options($('entry'),contract.entries)
  options($('saved'),view.saved)
  $('fields').replaceChildren()
  for(const [key,field] of Object.entries(contract.fields)){
    const label=document.createElement('label')
    label.textContent=field.label
    const input=document.createElement(field.type==='integer'?'input':'select')
    if(field.type==='integer'){
      input.type='number'
      input.min=field.min
      input.max=field.max
    }else options(input,field.type==='boolean'?['true','false']:field.options)
    input.id='field-'+key
    input.value=String(field.initial)
    label.append(input)
    $('fields').append(label)
  }
  $('actions').replaceChildren()
  for(const name of contract.actions){
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>{
      $('sequence').value+=($('sequence').value.trim()?'\n':'')+name
      generation++
    }
    $('actions').append(button)
  }
  $('panels').hidden=false
  $('status').textContent=view.projectId+' · '+view.engine+' · '+view.version.slice(0,12)
  tick=0
})
function scenario(){
  const values={}
  for(const [key,field] of Object.entries(view.contract.fields)){
    const value=$('field-'+key).value
    values[key]=field.type==='integer'?Number(value):field.type==='boolean'?value==='true':value
  }
  return {entry:$('entry').value,seed:Number($('seed').value),values,
    actions:$('sequence').value.split('\n').map(s=>s.trim()).filter(Boolean),expected:JSON.parse($('expected').value)}
}
$('download').onclick=()=>{
  if(!lastRun)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(lastRun,null,2)],{type:'application/json'}))
  link.download='scenario-report.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function show(result,input){
  lastRun={projectId:view.projectId,version:view.version,engine:view.engine,scenario:input,result}
  $('download').disabled=false
  tick=result.log.length
  $('state').textContent=JSON.stringify(result.state,null,2)
  $('log').textContent=JSON.stringify({tick,...result,state:undefined},null,2)
  $('status').textContent=result.divergence?'First divergence at tick '+result.divergence.tick:result.passed?'Matched · tick '+tick:'Assertion failed'
}
async function advance(id,n){
  const input=scenario()
  if(n<input.actions.length)input.expected={}
  input.actions=input.actions.slice(0,n)
  const data=await call('run',{scenario:input})
  if(id===generation)show(data.result,data.scenario)
}
$('panels').oninput=()=>{generation++;tick=0}
$('reset').onclick=action(id=>advance(id,0))
$('step').onclick=action(id=>advance(id,tick+1))
$('run').onclick=action(async id=>{
  const input=scenario(),end=input.actions.length
  const {trace,result}=await call('run',{scenario:input,trace:true})
  if(id!==generation)return
  if(trace){
    for(const frame of trace){
      if(frame.tick<=tick||frame.tick===end)continue
      const actions=input.actions.slice(0,frame.tick)
      show({state:frame.state,log:result.log.slice(0,frame.tick),assertions:[],passed:true},{...input,actions,expected:{}})
      $('status').textContent='Inspecting step '+frame.tick+' of '+end
      await new Promise(resolve=>setTimeout(resolve,100))
      if(id!==generation)return
    }
    show(result,input)
    return
  }
  do{await advance(id,Math.min(tick+1,end))}while(id===generation&&tick<end)
})
$('pause').onclick=()=>{generation++;$('status').textContent='Paused after '+tick+' actions'}
$('save').onclick=action(async id=>{
  const name=$('name').value
  const data=await call('save',{name,scenario:scenario(),approved:true})
  if(id!==generation)return
  $('saved').add(new Option(name,name,true,true))
  show(data.result,data.scenario)
})
$('replay').onclick=action(async id=>{
  const {scenario:s,result}=await call('replay',{name:$('saved').value})
  if(id!==generation)return
  $('entry').value=s.entry
  $('seed').value=s.seed
  for(const [key,value] of Object.entries(s.values))$('field-'+key).value=String(value)
  $('sequence').value=s.actions.join('\n')
  $('expected').value=JSON.stringify(s.expected)
  show(result,s)
})
