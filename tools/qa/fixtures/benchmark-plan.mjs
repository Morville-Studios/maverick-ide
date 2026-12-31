// Synthetic inputs for checking the IDE workflow only. No hardware claims.
const profile={mode:'pc',backend:'webgl2',width:1280,height:720,hz:60}
const series=value=>Array(60).fill(value)
const samples=['F','E'].flatMap((grade,i)=>['cpu','graphics','memory'].map(resource=>({
  grade,resource,framesMs:series(16),cpuMs:series(2+i*2),gpuMs:series(2+i*2),bytes:2**(20+i)
})))
export default {
  profile,engine:'1.3.1',build:'game-a',assets:'art-a',fixture:'synthetic',seed:5,tickHz:60,limits:{draws:60},
  calibration:()=>({profile,version:1,samples}),
  run(scenario,preset){
    const high=preset==='quality-high'
    return {raw:['fixture/'+scenario],outcome:'passed',framesMs:series(16),
      cpuMs:series(high?3:1),gpuMs:series(high?4:1),
      peaks:{memory:high?1500000:500000,draws:30,triangles:4000,actors:2,stalls:0,startup:150,download:3000000}}
  }
}
