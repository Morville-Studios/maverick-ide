import assert from 'node:assert/strict'

// A row represents exactly one drawing callback. No simulation step in a
// frame is valid at refresh rates above 60 Hz. Never discard those rows.
export function gameCapture(id,info,samples,timed) {
  assert.ok(samples.length >= 30,'Insufficient frames')
  const peaks={actors:2,draws:0,triangles:0,startup:info.cold.first,download:info.data.download}
  const framesMs=[],cpuMs=[],gpuMs=[]
  let steps=0,elapsed=0
  for(const [interval,wall,draws,triangles,gpu,sim,count] of samples){
    assert.ok(Number.isFinite(interval)&&interval>0,'Invalid frame interval')
    assert.ok(Number.isInteger(count)&&count>=0&&Number.isFinite(sim)&&sim>=0&&sim<=wall,'Invalid simulation timing')
    assert.ok(count>0||sim===0,'Simulation time without an update')
    framesMs.push(interval)
    if(timed)cpuMs.push(sim)
    if(Number.isFinite(gpu)&&gpu>0)gpuMs.push(gpu)
    steps+=count
    elapsed+=interval
    peaks.draws=Math.max(peaks.draws,draws)
    peaks.triangles=Math.max(peaks.triangles,triangles)
  }
  if(timed){
    assert.ok(steps>30&&steps<=Math.ceil(elapsed*0.06)+1,'Unexpected fixed-step count')
    assert.ok(cpuMs.some(t=>t>0),'No simulation timings')
  }else assert.equal(steps,0)
  const capture={raw:[id],outcome:'passed',framesMs,peaks}
  if(timed)capture.cpuMs=cpuMs
  // Disjoint queries invalidate the series. Never shift later GPU samples
  // onto a different frame, and never report unavailable timings as zero.
  if(gpuMs.length===samples.length)capture.gpuMs=gpuMs
  return {steps,capture}
}
