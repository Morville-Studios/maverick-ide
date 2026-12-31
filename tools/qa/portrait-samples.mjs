// Injected only into a disposable Studio after its production build.
import {mountViewport} from '@morvillestudios/maverick/render3d'
import {prepareRoom} from '@morvillestudios/maverick/production'
import {createCameraBank,rendererVersion3D} from '@morvillestudios/maverick/cinematic'

export async function measure(){
  const room=await (await fetch('/room.json')).json()
  const host=document.createElement('div')
  document.body.append(host)
  let view,bank,assets
  try{
    view=mountViewport(host,{studio:true})
    view.resize(432,432,1)
    bank=createCameraBank(view)
    assets=await prepareRoom(view,room,async hash=>(await fetch('/models/'+hash+'.glb')).arrayBuffer())
    const {id,asset,position,idle}=room.actors[0]
    const frame=t=>({...room.world,nodes:[],actors:[{id,asset,position,motion:{clip:idle,seconds:t/24}}]})
    const panel={...room.world.camera,id:'portrait',rect:[0,0,1,1],look:'realistic'}
    const times=[0,3,6,9,12,15,18,21]
    const report={version:rendererVersion3D}
    for(const precision of rendererVersion3D==='1.3.1'?[false,true]:[false]){
      const panels=[precision?{...panel,settings:{float32Blend:true}}:panel]
      try{await bank.prepareFrameAsync(frame(0),panels)}
      catch(error){
        if(!precision||!error.message.includes('float32Blend unavailable'))throw error
        await bank.prepareFrameAsync(frame(0),[panel])
        report.precise='unsupported'
        break
      }
      const capture=t=>bank.capture(frame(t),panels).rgba
      const reference=times.map(t=>capture(t).slice())
      if(!reference[0].some((v,i)=>v!==reference[1][i]))throw Error('Missing portrait animation')
      let max=0,changed=0,exact=0
      for(const i of [7,6,5,4,3,2,1,0,3,7,1,6,0,4,2,5]){
        const pixels=capture(times[i])
        const before=changed
        for(let k=0;k<pixels.length;k++){
          const delta=Math.abs(pixels[k]-reference[i][k])
          if(delta){changed++;max=Math.max(max,delta)}
        }
        if(changed===before)exact++
      }
      report[precision?'precise':'default']={exact,comparisons:16,changedChannels:changed,max}
    }
    return report
  }finally{
    bank?.dispose()
    assets?.release()
    view?.dispose()
    host.remove()
  }
}
