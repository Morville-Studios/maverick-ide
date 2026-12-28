'use strict'
// A disposable offline contract. This module has no network or provider credentials.
function mockBoard({item,online=true,canAttach=false}){
  const receipts=new Map()
  function read(id){
    if(!online)throw Error('Board offline. Local stage preserved.')
    if(item.id!==id)throw Error('Choose an existing board item.')
    return structuredClone(item)
  }
  function attach({id,expected,key,evidence}){
    read(id)
    if(!canAttach)throw Error('Evidence attachment permission denied.')
    const previous=receipts.get(key)
    if(previous){
      if(previous.evidence!==evidence)throw Error('A retry cannot change its evidence.')
      return read(id)
    }
    if(expected!==item.revision)throw Error('Board revision changed. Refresh before attaching.')
    receipts.set(key,{evidence})
    item={...item,revision:item.revision+1,evidence:[...item.evidence,evidence]}
    return read(id)
  }
  return {read,attach,setOnline:value=>{online=value},setPermission:value=>{canAttach=value}}
}
function sync(stage,input,receipt,board){
  if(!board)throw Error('No board connected. The integration is pending.')
  const id=input.item
  const existing=stage.board
  if(existing&&existing.id!==id)throw Error('Cannot replace a linked item.')
  const item=board.read(id)
  if(input.operation==='attach'){
    const evidence=stage.evidence.find(e=>e.at===input.evidenceAt)
    if(!existing||!evidence)throw Error('Link an item and select recorded evidence first.')
    if(existing.revision!==input.boardRevision)throw Error('Reload the linked item.')
    const key=JSON.stringify([receipt.project.id,stage.id,id,evidence.at])
    if(input.mode==='plan'){
      if(item.revision!==existing.revision)throw Error('Board revision changed. Refresh first.')
      return
    }
    Object.assign(item,board.attach({id,expected:existing.revision,key,evidence:evidence.note}))
  }
  stage.board={...item,source:'PM / Ultron mock v1 · live integration pending',lastSync:receipt.at}
}
module.exports={mockBoard,sync}
