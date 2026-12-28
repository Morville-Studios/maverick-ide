// Stateless samples let the creator seek across a cut or retry after a failed load.
export function inspectInteraction(engine,cinematic,source,seconds){
  if(![engine.gripTrack3D,engine.sweepAnimatedContact3D,cinematic.cameraTrack3D].every(fn=>typeof fn==='function'))
    throw Error('The installed engine lacks the required interaction or camera APIs.')
  const {subject,spans,sample,segments}=source
  if(!Number.isFinite(seconds)||seconds<0)throw Error('Choose a nonnegative time.')
  const matches=segments.filter(s=>seconds>=s.start&&seconds<s.end)
  if(matches.length!==1)throw Error('Choose a time inside exactly one shot.')
  const {start,end,targets,from,to,radius,panel,keys,options}=matches[0]
  const camera=cinematic.cameraTrack3D(panel,keys,options)(seconds-start)
  const grip=engine.gripTrack3D(subject,spans,sample)(seconds)
  const contact=engine.sweepAnimatedContact3D(targets,from,to,start,end,radius)
  return {seconds,shot:panel.id,interval:[start,end],camera:{position:camera.position,target:camera.target,fov:camera.fov},
    support:grip?.support??null,position:grip?.position??null,constraint:grip?.constraint??null,contact:contact??null}
}
