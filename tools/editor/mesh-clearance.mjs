// Signed separation from a horizontal reference plane, not a collision or contact test.
export function clearance(sample,source){
  const {floor,minY}=sample
  const mm=(minY-floor)*1000
  if(!Number.isFinite(floor)||!Number.isFinite(minY)||!Number.isFinite(mm))
    return {status:'unsupported',source,reason:'Expected finite world heights in metres.'}
  return {...sample,source,status:'measured',mm}
}

export function inspectMesh(view,actor,index,info,tick,floor){
  const source='room'
  const unsupported=reason=>({status:'unsupported',source,reason})
  const mesh=info?.meshes?.[index]
  if(!actor||!mesh||!view.readGeometry)return unsupported('Select a loaded actor and an available mesh.')
  try{
    const geometry=view.readGeometry(actor.id,index)
    const p=geometry.positions
    if(geometry.asset!==actor.asset||geometry.mesh!==index||!p?.length||p.length%3)
      return unsupported('No matching world geometry for this frame.')
    let minY=Infinity
    for(let i=1;i<p.length;i+=3)minY=Math.min(minY,p[i])
    return clearance({actor:actor.id,mesh:mesh.name,index,tick,tier:actor.asset.slice(4),
      space:'world-y-up-metres',floor,minY},source)
  }catch(error){return unsupported(error.message)}
}
