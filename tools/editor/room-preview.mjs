import {previewBudgets} from './room-budgets.mjs'

// The renderer belongs to the open game. Older versions ignore evaluateOnly.
export function poseSampler(view,frame,actor,version){
  const patch=/^1\.3\.(\d+)$/.exec(version)
  const evaluateOnly=patch && Number(patch[1])>=1
  return next=>{
    const scene={...frame,actors:frame.actors.map(value=>value===actor?next:value)}
    const stats=evaluateOnly?view.render(scene,{evaluateOnly:true}):view.render(scene)
    if(stats.status!=='ready')throw Error('Pose unavailable: '+stats.status)
    return view.readPose(actor.id)
  }
}

// Only the installed game package interprets measurements. Never turn example
// thresholds into a hardware score or change the simulation for a preview.
export function budgetInspector($){
  if(!previewBudgets)return
  $('budget-panel').hidden=false
  $('budget-file').onchange=async event=>{
    const [file]=event.target.files
    if(!file)return
    event.target.value=''
    const report=$('budget-report')
    try{
      if(file.size>2**20)throw Error('Use a preview plan up to 1 MiB.')
      const {score,requirements,plan,observations=[]}=JSON.parse(await file.text())
      if(!Array.isArray(observations))throw Error('Use an array of frame observations.')
      const budget=previewBudgets(score,requirements,plan)
      const initial=budget.current()
      for(const frame of observations)budget.observe(frame)
      report.textContent=JSON.stringify({comparison:budget.comparison,initial,frames:observations.length,
        current:budget.current()},null,2)
    }catch(error){report.textContent=error.message}
  }
}

export function facialInspector({$,view,engine,draw,status}){
  const mesh=$('face-mesh'),target=$('face-target'),report=$('face-report')
  let actor,info,track
  function clear(){
    track=undefined
    report.textContent=''
  }
  function select(next,asset){
    if(actor===next&&info===asset)return
    const redraw=!!track
    clear()
    actor=next
    info=asset
    mesh.replaceChildren()
    if(engine.facialTrack3D&&view.readMorphs)info?.meshes?.forEach(({name,morphs},index)=>{
      if(morphs.length)mesh.add(new Option(index+' · '+name,String(index)))
    })
    $('face-panel').hidden=!mesh.length
    targets()
    if(redraw)draw()
  }
  function targets(){
    const names=info?.meshes?.[mesh.value]?.morphs??[]
    target.replaceChildren(...names.map(name=>new Option(name,name)))
  }
  mesh.onchange=()=>{targets();clear();draw()}
  target.onchange=$('face-clear').onclick=()=>{clear();draw()}
  $('face-start').onclick=()=>{
    try{
      const keys=JSON.parse($('face-keys').value)
      const channel={name:'preview',keys,meshMorphs:[{mesh:Number(mesh.value),target:target.value,gain:1}]}
      track=engine.facialTrack3D(info,[channel],{layer:'studio'})
      draw()
    }catch(error){clear();draw();status(error.message,true)}
  }
  return {select,
    apply(frame,tick){
      if(!track)return
      const index=frame.actors?.findIndex(a=>a.id===actor.id)
      if(!(index>=0)||frame.actors[index].asset!==actor.asset){
        clear()
        report.textContent='Bind again after returning to the original model.'
        return
      }
      frame.actors[index]=track({...frame.actors[index],inspectMorphs:true},tick)
    },
    inspect(){
      if(!track)return
      const selected=view.readMorphs(actor.id).find(row=>row.mesh===Number(mesh.value)&&row.target===target.value)
      report.textContent=selected?JSON.stringify(selected,null,2):'No sample for this mesh in the current view.'
    }}
}
