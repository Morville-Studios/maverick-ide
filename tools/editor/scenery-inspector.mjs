// The game lends an isolated preview cell. Runtime eligibility stays in Maverick.
export function inspectScenery(engine,cell,createWorker){
  const {group,mesh,authored,draw}=cell
  if(cell.immutable!==true||!group?.isObject3D||!mesh?.isMesh||!group.children.includes(mesh))
    throw Error('Register an immutable preview group and one of its direct meshes.')
  const source=mesh.geometry
  const cache=new engine.StaticDetailCache3D(createWorker)
  let batch,generated,current,closed=false
  function reset(){
    batch?.dispose()
    batch=undefined
    mesh.geometry=source
    generated?.dispose()
    generated=undefined
  }
  function report(mode,extra={}){
    const geometry=mesh.geometry
    const bytes=[geometry.index,...Object.values(geometry.attributes)].reduce((n,a)=>n+(a?.array?.byteLength??0),0)
    const calls=draw?.()
    return {mode,vertices:geometry.attributes.position?.count,geometryBytes:bytes,
      cacheBytes:cache.residentBytes,drawCalls:Number.isInteger(calls)?calls:'unmeasured',...extra}
  }
  return {
    async apply(mode,keep=0.5){
      if(closed)throw Error('Preview was closed.')
      current?.abort()
      current=new AbortController()
      const signal=current.signal
      reset()
      try{
        if(mode==='batch'){
          batch=engine.batchScenery3D(group)
          return report(mode,{eligibleInstances:batch.instances,batches:batch.batches})
        }
        if(mode==='original')return report(mode)
        if(!['authored','worker'].includes(mode))throw Error('Unknown geometry option.')
        if(mode==='authored'&&!authored)throw Error('No authored level registered.')
        const result=await cache.prepare(mesh,{keep,signal,authored:mode==='authored'?authored:undefined})
        if(signal.aborted){
          if(result.source!=='authored')result.geometry.dispose()
          throw Error('Preview superseded.')
        }
        if(result.source!=='authored')generated=result.geometry
        mesh.geometry=result.geometry
        return report(result.source,{workerMs:result.workerMs})
      }catch(error){
        if(!signal.aborted){reset();draw?.()}
        throw error
      }
    },
    dispose(){
      if(closed)return
      closed=true
      current?.abort()
      reset()
      cache.clear()
      cell.dispose?.()
    }
  }
}
