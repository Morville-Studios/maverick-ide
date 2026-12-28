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
export function runScenario(runtime,registration,scenario,observe){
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
  for(const [tick,action] of actions.entries()){
    const frame={held:[action],pressed:[action],released:[],axes:[],touches:[]}
    replay.record(frame)
    step(state,frame,replay.stepSeconds,tick)
    replay.checkpoint(state)
    log.push({tick:tick+1,action})
  }
  const divergence=replay.firstDivergence(step)
  if(observe)observe(replay.snapshot().checkpoints)
  const assertions=Object.entries(expected).map(([key,value])=>{
    if(!Object.hasOwn(state,key)||!['string','boolean','number'].includes(typeof value))
      throw Error('Expected a known scalar assertion.')
    return {key,expected:value,actual:state[key],passed:state[key]===value}
  })
  return {state,log,assertions,divergence,passed:!divergence&&assertions.every(test=>test.passed)}
}
