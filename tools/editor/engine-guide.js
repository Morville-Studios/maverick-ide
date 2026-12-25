const topics=[
  ['Move a player','Bind actions in src/game/InputPreset.ts for keyboard, pointer, gamepad and touch. Inspect held actions in Play.','InputManager controlProfile GamepadFeedback captureInputFrame','08-input-controls.html','Circus','examples/circus/'],
  ['Build a world','Use Map Studio for grids and timed Tiled IDs. Connect floors through explicit links and steer around moving actors in scene updates.','TileMap NavigationMesh3D NavigationTiles3D CrowdPaths3D steerCrowd3D GroundController3D','07-isometric-and-pathfinding.html'],
  ['Interact and collide','Author blockers in Object Studio. Test triggers with the Play overlay. Use shape casts for projectiles and joints for moving machinery.','RigidWorld2D castShape2D PhysicsWorld3D sliderJoint3D CharacterController3D InteractionSlots3D','09-collisions-and-physics.html','Kung Fu','examples/kungfu/'],
  ['Light a scene','Adjust the Room camera, shading and emitters first. Bake static lights for fixed rooms. Check material graphs before loading.','StaticLightmap3D prepareSceneLighting3D diagnoseShader3D Weather3D WaterSurface3D ParticleSystem3D','13-lighting-and-particles.html','Lantern Lake','examples/basic/'],
  ['Keep frames smooth','Compare backends in Room. Stream regions near the camera and profile before enabling occlusion or batching.','createGraphicsSession3D PreviewQuality3D FrameProfiler3D SceneStream3D WorldStream3D VisibilityCells3D TerrainGrid3D',null,'Town Square','town/'],
  ['Direct actors','Use Room to assign clips. Resolve competing poses before applying foot constraints. Select lower detail for distant crowds.','AnimationGraph3D solveEffectors3D CrowdDirector3D CharacterStream3D inspectGLB',null,'Office','office/'],
  ['Save progress','Store versioned slots at checkpoints. For shared games validate fixed input on the authority and replay recorded actions to reproduce bugs.','SaveManager FixedReplay ReplicationServer ReplicationClient GameAuthority','14-save-system.html'],
  ['Present a story','Use UI Studio for layout, screen masks for clipping and Audio Studio for assets. Route speech separately from music and release video on scene exit.','UIManager ScreenPass GameVideo createMixerGraph SoundMixer SubtitleTrack','12-web-audio.html'],
  ['Find a slowdown','Inspect Play loading and hook times. Tag resources by owner and compare snapshots before and after leaving a scene.','RuntimeDiagnostics RuntimeTrace LoadingSession inspectFrame3D']
]
const $=id=>document.getElementById(id)
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
function link(label,path){
  return Object.assign(node('a',label),{href:'https://maverick.morvillestudios.com/'+path})
}
function show(modules){
  const terms=$('search').value.toLowerCase().trim().split(/\s+/)
  $('results').replaceChildren()
  for(const {specifier,members} of modules){
    const matches=members.filter(m=>terms.every(t=>(specifier+' '+m.name+' '+m.description).toLowerCase().includes(t)))
    if(!matches.length)continue
    const group=node('details','')
    group.append(node('summary',specifier+' · '+matches.length))
    group.open=matches.length<=8
    for(const {name,typeOnly,description} of matches){
      const p=node('p','')
      p.append(node('code','import '+(typeOnly?'type ':'')+'{ '+name+' } from '+JSON.stringify(specifier)),node('br',''),description)
      group.append(p)
    }
    $('results').append(group)
  }
  if(!$('results').childElementCount)$('results').textContent='No matching declaration in this installation.'
}
try{
  const response=await fetch('./engine-api.json')
  if(!response.ok)throw Error('Open this page from a running game in Maverick IDE.')
  const {version,modules,target}=await response.json()
  $('version').textContent='Installed Maverick '+version+(version===target?'':' · IDE targets '+target+'. Back up and test an upgrade on a copy. Opening a project leaves its dependencies unchanged.')
  const available=new Set(modules.flatMap(m=>m.members.map(x=>x.name)))
  for(const [title,tip,names,lesson,demo,path] of topics){
    const card=node('article','')
    card.append(node('h2',title),node('p',tip))
    for(const name of names.split(' ').filter(n=>available.has(n))){
      const a=node('a',name)
      a.href='#api'
      a.onclick=()=>{$('search').value=name;show(modules)}
      card.append(a,' ')
    }
    card.append(node('br',''))
    if(lesson)card.append(link('Wiki lesson',lesson),' ')
    if(demo)card.append(link('Play '+demo,path))
    $('topics').append(card)
  }
  $('search').oninput=()=>show(modules)
  show(modules)
}catch(error){$('version').textContent=error.message}

let generation=0
async function inspect(){
  const id=++generation
  const file=$('source').files[0],kind=$('kind').value,slider=$('tick')
  slider.hidden=true
  slider.oninput=null
  $('details').textContent=''
  if(!file)return
  try{
    const data=JSON.parse(await file.text())
    if(kind==='replay'){
      const engine=await import('@morvillestudios/maverick')
      if(id!==generation)return
      if(!engine.FixedReplay)throw Error('Replay checks require a newer game engine.')
      const replay=engine.FixedReplay.restore(data).snapshot()
      slider.max=replay.frames.length
      slider.value=0
      slider.hidden=false
      slider.oninput=()=>{
        const tick=Number(slider.value)
        const checkpoint=replay.checkpoints.findLast(c=>c.tick<=tick)
        $('details').textContent=JSON.stringify({tick,seconds:tick*replay.stepSeconds,
          input:tick?replay.frames[tick-1]:null,nearestCheckpoint:checkpoint},null,2).slice(0,12000)
      }
      slider.oninput()
    }else{
      const engine=await import('@morvillestudios/maverick/production')
      if(id!==generation)return
      if(!engine.diagnoseShader3D)throw Error('Shader checks require a newer game engine.')
      const issues=engine.diagnoseShader3D(data,kind)
      $('details').textContent=issues.join('\n')||'No graph issues reported.'
    }
  }catch(error){if(id===generation)$('details').textContent=error.message}
}
$('source').onchange=$('kind').onchange=inspect
