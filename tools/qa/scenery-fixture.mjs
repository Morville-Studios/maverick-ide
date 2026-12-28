// Disposable project registration. Only game-owned static, untextured props qualify.
import {Scene,Group,Mesh,MeshBasicMaterial,IcosahedronGeometry,PerspectiveCamera,WebGLRenderer} from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function shape(detail){
  const source=new IcosahedronGeometry(0.28,detail)
  source.deleteAttribute('normal')
  source.deleteAttribute('uv')
  const result=mergeVertices(source)
  source.dispose()
  return result
}
export const cells={
  stones(host){
    const scene=new Scene(),group=new Group(),camera=new PerspectiveCamera(48,2,0.1,30)
    const renderer=new WebGLRenderer()
    renderer.setSize(240,120)
    host.append(renderer.domElement)
    camera.position.z=2
    scene.add(group)
    const material=new MeshBasicMaterial({color:0x71d9eb})
    const geometry=shape(3),authored=shape(1)
    for(let i=0;i<4;i++){
      const item=new Mesh(geometry,material)
      item.position.x=(i-1.5)*0.65
      group.add(item)
    }
    return {immutable:true,group,mesh:group.children[0],authored,
      draw(){renderer.render(scene,camera);return renderer.info.render.calls},
      dispose(){
        if(group.children.length!==4||group.children.some(m=>m.geometry!==geometry))throw Error('Source geometry not restored')
        geometry.dispose()
        authored.dispose()
        material.dispose()
        renderer.dispose()
        renderer.domElement.remove()
      }}
  }
}
