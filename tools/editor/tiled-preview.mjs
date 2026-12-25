import {TileMap} from '@morvillestudios/maverick'

// Keep Tiled metadata intact. The engine owns projection, picking and animation.
export function tiledDocument(input){
  if(!TileMap.prototype.getDisplayTile)throw Error('Upgrade the game to Maverick 1.0.0 for animated Tiled editing.')
  const source=structuredClone(input)
  const layers=source.layers?.filter(l=>l.type==='tilelayer')
  if(source.type!=='map'||source.infinite||!layers?.length||source.width*source.height>65536)
    throw Error('Choose a finite TMJ with up to 65,536 cells and a top-level tile layer.')
  for(const l of layers){
    if(!l.name||l.x||l.y||l.offsetx||l.offsety||l.width!==source.width||l.height!==source.height||
       !Array.isArray(l.data)||l.data.some(id=>!Number.isSafeInteger(id)||id<0||id>=0x10000000))
      throw Error('Use named, full-size JSON tile layers without offsets or flipped tiles.')
  }
  const map=TileMap.fromTiled(source)
  const ids=new Set([0])
  for(const l of layers)for(const id of l.data)ids.add(id)
  const changes=[]
  function paint(layer,x,y,id){
    if(!ids.has(id)||!layers.includes(layer)||![x,y].every(Number.isInteger)||x<0||y<0||x>=source.width||y>=source.height)
      throw Error('Choose a tile and a cell inside the map.')
    const old=map.getTile(layer.name,x,y)
    if(old===id)return
    map.setTile(layer.name,x,y,id)
    layer.data[y*source.width+x]=id
    changes.push({layer,x,y,old})
  }
  function undo(){
    const change=changes.pop()
    if(!change)return
    const {layer,x,y,old}=change
    map.setTile(layer.name,x,y,old)
    layer.data[y*source.width+x]=old
  }
  return {source,layers,ids,map,paint,undo,get dirty(){return changes.length>0}}
}

export function bindTiledPreview(download,handle){
  const $=id=>document.getElementById(id)
  const dialog=$('tmj'),canvas=$('tmj-grid'),ctx=canvas.getContext('2d')
  $('tmj-open').onclick=async()=>{
    try{
      const file=$('import-file').files[0]
      if(!file)throw Error('Select a Tiled JSON file first.')
      const doc=tiledDocument(JSON.parse(await file.text()))
      const {map,layers,source}=doc
      const {columns,rows,tileWidth,tileHeight,orientation}=map.Config
      $('tmj-layer').replaceChildren(...layers.map((l,i)=>new Option(l.name,String(i))))
      $('tmj-id').replaceChildren(...Array.from(doc.ids,id=>new Option(id?'GID '+id:'Erase',String(id))))
      const layer=()=>layers[Number($('tmj-layer').value)]
      const points=[]
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
      for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
        const p=map.tileToWorld(x,y)
        points.push({x,y,p})
        left=Math.min(left,p.x);right=Math.max(right,p.x)
        top=Math.min(top,p.y);bottom=Math.max(bottom,p.y)
      }
      const scale=Math.min(canvas.width/(right-left+tileWidth),canvas.height/(bottom-top+tileHeight))
      const radius=Math.min(26,scale*Math.min(tileWidth,tileHeight)*.31)
      function draw(){
        ctx.clearRect(0,0,canvas.width,canvas.height)
        map.setAnimationTime(Number($('tmj-ms').value))
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=Math.max(9,radius)+'px monospace'
        for(const {x,y,p} of points){
          const id=map.getDisplayTile(layer().name,x,y)
          const px=(p.x-left+tileWidth/2)*scale,py=(p.y-top+tileHeight/2)*scale
          ctx.fillStyle=id?'hsl('+id*67+' 52% 35%)':'#24374d'
          ctx.beginPath();ctx.arc(px,py,radius,0,2*Math.PI);ctx.fill()
          if(radius>=8){ctx.fillStyle='white';ctx.fillText(String(id),px,py,radius*1.7)}
        }
        $('tmj-info').textContent=orientation+' · '+columns+' × '+rows+' · '+$('tmj-ms').value+' ms'+(doc.dirty?' · edited':'')
      }
      $('tmj-ms').oninput=$('tmj-layer').onchange=draw
      canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect()
        const wx=(e.clientX-rect.left)*canvas.width/rect.width/scale+left-tileWidth/2
        const wy=(e.clientY-rect.top)*canvas.height/rect.height/scale+top-tileHeight/2
        const {x,y}=map.worldToTile(wx+(orientation==='orthogonal'?tileWidth/2:0),wy+(map.layout?0:tileHeight/2))
        if(x>=0&&y>=0&&x<columns&&y<rows){doc.paint(layer(),x,y,Number($('tmj-id').value));draw()}
      }
      $('tmj-undo').onclick=()=>{doc.undo();draw()}
      $('tmj-export').onclick=()=>download(source,'edited.tmj')
      dialog.oncancel=e=>{if(doc.dirty&&!confirm('Close the edited copy? Download it first to keep your changes.'))e.preventDefault()}
      $('tmj-close').onclick=()=>dialog.requestClose()
      draw()
      dialog.showModal()
    }catch(error){handle(error)}
  }
}
