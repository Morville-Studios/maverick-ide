// Pure project callbacks. The moving sheet crosses the probe once per shot.
export const subject='parcel'
export const spans=[{start:0,end:1,support:'lift'},{start:1,end:1.75,support:'cart'}]
export function sample(id,seconds){
  return {id,seconds,revision:'take-1',rotation:[0,0,0,1],
    position:id==='lift'?[0,seconds,0]:id==='cart'?[seconds,1,0]:[0,0,0]}
}
export const segments=[0,1].map(start=>({
  start,end:start+1,from:[0,0,0],to:[0,0,0],radius:0.1,
  targets:[{id:'door',maxSpeed:2,sample(seconds){
    const z=2*(seconds-start)-1
    return {positions:[-1,-1,z,1,-1,z,0,1,z]}
  }}],
  panel:{id:start?'reverse':'wide',position:[0,1,start?-4:4],target:[0,1,0],fov:Math.PI/4,rect:[0,0,1,1]},
  keys:[{at:0,truck:0},{at:1,truck:0.4}]
}))
