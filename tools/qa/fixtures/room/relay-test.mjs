import {advance,initialRelay} from '../src/game/relay.mjs'
export const contract={version:1,entries:['relay'],actions:['D','W','Jump','A','S','release'],fields:{}}
export const start=()=>initialRelay()
export function step(state,input,seconds,tick){
  const key=input.pressed[0]
  advance(state,key==='release'?'':key,tick)
}
