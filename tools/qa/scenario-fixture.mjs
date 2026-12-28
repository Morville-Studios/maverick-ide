// A game-owned registration copied only into disposable QA projects.
export const contract={
  version:1,
  entries:Array.from({length:99},(_,i)=>'stage-'+(i+1)),
  fields:{
    level:{label:'Level',type:'integer',min:1,max:99,initial:1},
    coins:{label:'Coins',type:'integer',min:0,max:500,initial:0},
    item:{label:'Equipped item',type:'choice',options:['none','key','shield'],initial:'none'},
    quest:{label:'Quest accepted',type:'boolean',initial:false}
  },
  actions:['spawn','despawn','battle','right','open-gate']
}
export function start({entry,seed,values}){
  return {entry,seed,...values,x:0,target:false,won:false,gate:false}
}
export function step(state,input){
  const action=input.pressed[0]
  if(action==='spawn')state.target=true
  if(action==='despawn')state.target=false
  if(action==='right')state.x++
  if(action==='battle'&&state.target&&state.level>=5){state.won=true;state.coins+=2}
  if(action==='open-gate'&&state.item==='key'&&state.quest&&state.won)state.gate=true
}
