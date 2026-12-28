const projectModule='/tools/interaction-preview.mjs'
import * as engine from '@morvillestudios/maverick/production'
import {inspectInteraction} from './interaction-inspector.mjs'
const $=id=>document.getElementById(id)
$('inspect-motion').onclick=async()=>{
  $('inspect-motion').disabled=true
  const report=$('motion-report')
  report.textContent='Reading project interaction…'
  try{
    const [source,cinematic]=await Promise.all([
      import(/* @vite-ignore */ projectModule),
      import('@morvillestudios/maverick/cinematic')
    ])
    const result=inspectInteraction(engine,cinematic,source,$('motion-time').valueAsNumber)
    report.textContent=JSON.stringify(result,null,2)
  }catch(error){report.textContent='Unavailable · '+error.message}
  finally{$('inspect-motion').disabled=false}
}
