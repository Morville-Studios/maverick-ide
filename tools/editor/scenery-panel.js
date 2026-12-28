const projectModule='/tools/scenery-preview.mjs'
import * as engine from '@morvillestudios/maverick/production'
import {inspectScenery} from './scenery-inspector.mjs'
const $=id=>document.getElementById(id)
let cells,preview,operation=0
const report=$('cell-report')
function close(){
  operation++
  preview?.dispose()
  preview=undefined
  $('cell-stage').replaceChildren()
  report.textContent=''
}
async function show(mode){
  const key=++operation
  try{
    if(!cells)throw Error('Load the game scenery catalog first.')
    const id=$('cell-select').value
    if(!preview){
      const cell=await cells[id]($('cell-stage'))
      if(operation!==key){cell.dispose?.();return}
      try{
        preview=inspectScenery(engine,cell,()=>new Worker('/src/game/Detail.worker.ts',{type:'module'}))
      }catch(error){cell.dispose?.();throw error}
    }
    const data=await preview.apply(mode,$('cell-keep').valueAsNumber)
    if(operation===key)report.textContent+=JSON.stringify(data,null,2)+'\n'
  }catch(error){if(operation===key)report.textContent+='Unavailable · '+error.message+'\n'}
}
$('cell-open').onclick=async()=>{
  close()
  try{
    const source=await import(/* @vite-ignore */ projectModule)
    const names=Object.keys(source.cells)
    if(!names.length)throw Error('Empty scenery catalog')
    cells=source.cells
    $('cell-select').replaceChildren(...names.map(id=>new Option(id,id)))
    await show('original')
  }catch(error){report.textContent='Register preview cells in tools/scenery-preview.mjs. '+error.message}
}
$('cell-select').onchange=()=>{close();show('original')}
for(const button of document.querySelectorAll('[data-scenery]'))button.onclick=()=>show(button.dataset.scenery)
$('cell-close').onclick=close
window.addEventListener('pagehide',close)
