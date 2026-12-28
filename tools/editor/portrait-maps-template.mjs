// Only a game with portrait texture references loads the image adapter.
export const portraitMapsSource = `import {Texture} from 'three'
import {assetHash} from '@morvillestudios/maverick/production'

export function mapIds(portrait){
  const keys=new Set()
  for(const surface of Object.values(portrait.materials)){
    for(const key of ['coverage','flow','detail','poreNormal','wrinkleNormal'])if(key in surface)keys.add(surface[key])
    for(const layer of surface.layers??[])for(const key of ['mask','normal'])if(key in layer)keys.add(layer[key])
  }
  return [...keys]
}
export async function loadMaps(portrait,cache,base,signal,imports={}){
  for(const id of mapIds(portrait)){
    if(!/^[a-f0-9]{64}$/.test(id))throw Error('Unknown portrait map')
    if(Object.hasOwn(cache,id))continue
    let bytes=imports[id]
    if(!bytes){
      const response=await fetch(new URL('portrait-maps/'+id+'.png',base),{signal})
      if(!response.ok)throw Error('Missing portrait map '+id)
      bytes=await response.arrayBuffer()
    }
    if(await assetHash(bytes)!==id)throw Error('Portrait map digest changed')
    const image=new Image()
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
    try{
      image.src=url
      await image.decode()
      signal?.throwIfAborted()
      const texture=new Texture(image)
      texture.flipY=false
      texture.needsUpdate=true
      cache[id]=texture
    }finally{URL.revokeObjectURL(url)}
  }
}
export function releaseMaps(cache){
  for(const [id,texture] of Object.entries(cache)){
    texture.dispose()
    delete cache[id]
  }
}
`
