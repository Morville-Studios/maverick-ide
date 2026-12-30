// The trusted game supplies pure setup and step handlers. No timers or player storage here.
export function validateContract(contract){
  if(contract?.version!==1||!Array.isArray(contract.entries)||!contract.entries.length||
    contract.entries.length>500||new Set(contract.entries).size!==contract.entries.length)throw Error('Expected unique debug entries.')
  if(!Array.isArray(contract.actions)||contract.actions.length>100)throw Error('Invalid action list.')
  for(const name of [...contract.entries,...contract.actions,...Object.keys(contract.fields??{})]){
    if(typeof name!=='string'||!/^[a-zA-Z][\w.-]{0,79}$/.test(name)||Object.hasOwn(Object.prototype,name))
      throw Error('Invalid debug identifier.')
  }
  for(const field of Object.values(contract.fields??{})){
    if(!field?.label||!['integer','boolean','choice'].includes(field.type))throw Error('Unsupported field type or missing label.')
    if(field.type==='integer'&&(!Number.isSafeInteger(field.min)||!Number.isSafeInteger(field.max)||field.min>field.max))
      throw Error('Provide integer bounds.')
    if(field.type==='choice'&&(!Array.isArray(field.options)||!field.options.length||
      field.options.some(value=>typeof value!=='string')))throw Error('Provide choice options.')
    checkField(field,field.initial)
  }
  return contract
}
function checkField(field,value){
  if(!field||(field.type==='boolean'&&typeof value!=='boolean')||
    (field.type==='integer'&&(!Number.isSafeInteger(value)||value<field.min||value>field.max))||
    (field.type==='choice'&&!field.options.includes(value)))throw Error('Unsupported or out-of-range snapshot field.')
}
export function runScenario(runtime,registration,scenario,observe,{signal,reference}={}){
  const {entry,seed,values={},actions=[],expected={}}=scenario
  const contract=validateContract(registration.contract)
  if(typeof runtime.FixedReplay!=='function')throw Error('The installed engine lacks FixedReplay.')
  if(!contract.entries.includes(entry)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)
    throw Error('Unknown entry or invalid uint32 seed.')
  if(!Array.isArray(actions)||actions.length>600||actions.some(action=>!contract.actions.includes(action)))
    throw Error('Use at most 600 registered actions.')
  for(const [key,value] of Object.entries(values)){
    if(!Object.hasOwn(contract.fields,key))throw Error('Unknown scenario field.')
    checkField(contract.fields[key],value)
  }
  const snapshot=Object.fromEntries(Object.entries(contract.fields).map(([key,field])=>[key,values[key]??field.initial]))
  const state=registration.start({entry,seed,values:snapshot})
  const replay=new runtime.FixedReplay(contract.stepSeconds??1/60,state)
  const step=(target,input,dt,tick)=>registration.step(target,input,dt,tick)
  const log=[]
  const modern=typeof runtime.Game?.prototype.beginReplay==='function'&&
    typeof runtime.captureInputFrame==='function'&&typeof replay.verify==='function'&&
    typeof runtime.RuntimeDiagnostics?.prototype.beginTick==='function'
  const mode=modern?'Game.beginReplay':'legacy FixedReplay'
  const diagnostics=modern?new runtime.RuntimeDiagnostics(16):null
  const spans=[]
  diagnostics?.observeCosts((owner,start,end,tick)=>spans.push({owner,tick,ms:end-start}))
  function report(tick){
    if(!diagnostics)return
    const index=spans.findIndex(span=>span.tick>=tick)
    const end=index<0?spans.length:index+1
    return {...diagnostics.snapshot(),spans:spans.slice(Math.max(0,end-32),end),truncated:spans.length>32||end<spans.length}
  }
  let bytes=JSON.stringify(state).length
  function checkpoint(action){
    bytes+=JSON.stringify(state).length
    if(bytes>2000000)throw Error('Scenario checkpoints exceed 2 MB. Reduce the declared state or action count.')
    replay.checkpoint(state)
    log.push({tick:log.length+1,action})
  }
  function stop(status,last,error){
    return {status,mode,tick:log.length+1,passed:false,last,error:String(error?.message??error??'').slice(0,500),
      state:replay.seek(log.length,step),log,assertions:[],diagnostics:report(log.length+1)}
  }
  let last
  if(modern&&actions.length){
    // Resolve each authoring action as a discrete pulse, including repeats.
    const bind=input=>contract.actions.forEach(name=>input.bindAction(name,[name]))
    const source=new runtime.InputManager()
    bind(source)
    const frames=actions.map((action,index)=>{
      if(registration.inputFrame)return registration.inputFrame(action,index)
      source.setKeyState(action,true)
      source.update()
      const frame=runtime.captureInputFrame(source,[])
      source.setKeyState(action,false)
      source.update()
      return frame
    })
    class ScenarioGame extends runtime.Game{
      onReady(){bind(this.Input)}
      onDisengaged(){}
      onDraw(){}
      onUpdate(dt){
        const controls=frames[log.length].controls
        const frame=runtime.captureInputFrame(this.Input,controls?.indices??[],controls?.pad??0)
        diagnostics.time('update','playtest.step',()=>step(state,frame,dt,log.length))
        replay.record(frame)
      }
    }
    const game=new ScenarioGame({name:'Scenario',logLevel:runtime.GameLogLevels.warn,viewport:{fps:1/replay.stepSeconds}})
    let session
    try{
      game.start()
      game.pause()
      if(Math.abs(1/game.Viewport.Config.fps-replay.stepSeconds)>1e-10)
        return stop('unsupported',null,'The game does not support the requested timestep.')
      registration.prepareReplay?.(game,runtime)
      if(signal?.aborted)return stop('cancelled')
      session=game.beginReplay(frames,signal)
      for(const action of actions){
        diagnostics.beginTick(log.length+1)
        try{last=session.next()}
        catch(error){return stop('failed',session.last,error)}
        if(last.reason==='cancelled'||signal?.aborted)return stop('cancelled',last)
        if(last.status==='blocked')return stop('blocked',last)
        if(last.unsupported.length)return stop('unsupported',last)
        if(last.status!=='completed')return stop('failed',last)
        checkpoint(action)
      }
    }finally{
      session?.cancel()
      game.terminate()
    }
  }else if(!modern){
    // Pinned games retain their original v1 registration behavior.
    if(registration.prepareReplay||registration.inputFrame)return stop('unsupported',null,'Game.beginReplay is unavailable.')
    for(const [tick,action] of actions.entries()){
      if(signal?.aborted)return stop('cancelled')
      const frame={held:[action],pressed:[action],released:[],axes:[],touches:[]}
      replay.record(frame)
      step(state,frame,replay.stepSeconds,tick)
      checkpoint(action)
    }
  }
  const tape=replay.snapshot()
  observe?.(tape.checkpoints)
  let coverage,divergence=null
  if(modern&&actions.length){
    const baseline=reference?runtime.FixedReplay.restore({...tape,checkpoints:reference}):replay
    let verifying=0
    try{
      coverage=baseline.verify((target,input,dt,index)=>{
        verifying=index+1
        step(target,input,dt,index)
      },{maxTicks:600,signal})
    }catch(error){
      return {...stop('failed',last,error),tick:verifying,phase:'verification',diagnostics:report(verifying)}
    }
    if(coverage.status==='cancelled')return stop('cancelled',last)
    if(coverage.mismatch){
      const {from,to}=coverage.mismatch
      divergence=from===to?{tick:from,source:reference?'saved recording':'replay'}:{from,to}
    }
  }else if(!modern)divergence=replay.firstDivergence(step)
  const assertions=Object.entries(expected).map(([key,value])=>{
    if(!Object.hasOwn(state,key)||!['string','boolean','number'].includes(typeof value))
      throw Error('Expected a known scalar assertion.')
    return {key,expected:value,actual:state[key],passed:state[key]===value}
  })
  const passed=!divergence&&(!coverage||coverage.status==='matched')&&assertions.every(test=>test.passed)
  return {state,log,assertions,divergence,passed,mode,coverage,last,diagnostics:report(divergence?.tick??log.length),
    status:passed?'completed':coverage?.status==='incomplete'?'unsupported':'failed',tick:divergence?.tick??log.length}
}
