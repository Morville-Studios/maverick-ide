import * as engine from '@morvillestudios/maverick/production'

export const navigationAvailable = Boolean(Reflect.get(engine,'NavigationTiles3D') && Reflect.get(engine,'generateTerrain3D'))

// Use the same integer tile centres and deck order as the landscape brush.
// NavigationTiles3D samples a base plane, then receives explicit deck heights.
export function inspectRoute(room,points,kind='none',busy=false) {
  const [a,b,c,d]=room.bounds
  const left=Math.ceil(a+.5),top=Math.ceil(b+.5)
  const columns=Math.floor(c-.5)-left+1, rows=Math.floor(d-.5)-top+1
  if(columns<1||rows<1||columns*rows>4096)throw Error('Choose a room with up to 4096 ground cells.')
  const tiles=room.landscape??[]
  const deckOf=t=>t.deck??(t.bridge?1:0)
  const levels=1+Math.max(0,...tiles.map(deckOf))
  const grid={columns,rows,x:left-.5,z:top-.5,size:1,stepHeight:.4,
    levelCeilings:Array.from({length:levels},(_,i)=>i+1)}
  const id=({x,z,deck})=>{
    if(x<left||x>=left+columns||z<top||z>=top+rows||deck<0||deck>=levels)
      throw Error('Choose an existing deck and tile.')
    return deck*columns*rows+(z-top)*columns+x-left
  }
  const [from,to]=points.map(id)
  const links=kind==='none'?[]:[{id:'crossing',kind,from,to,cost:1,capacity:1,bidirectional:true}]
  const terrain={columns,rows,cellSize:1},origin=[grid.x,0,grid.z]
  const actor={radius:.25,height:1.8,maxSlopeRadians:.6}, obstacles=engine.roomColliders(room)
  const scene={...engine.generateTerrain3D({...terrain,origin,elevation:()=>0}),...actor,obstacles}
  const nav=new engine.NavigationTiles3D(scene,grid,links)
  const edits=[]
  for(const tile of tiles){
    const key=id({...tile,deck:deckOf(tile)})
    const patch={y:tile.y,walkable:true}
    try{nav.edit(key,patch)}catch(error){
      if(error.message!=='Obstructed tile')throw error
      patch.walkable=false
      nav.edit(key,patch)
    }
    edits.push([key,patch])
  }
  if(!nav.tile(from).walkable||!nav.tile(to).walkable)throw Error('Choose walkable endpoints. Check the selected deck and solid bounds.')
  const release=busy&&links.length?nav.reserve('crossing','preview',from,to):null
  try {
    const path=nav.path(from,to)
    const source=[
      "import {generateTerrain3D, NavigationTiles3D} from '@morvillestudios/maverick/production'",
      'const ground = generateTerrain3D({ ...'+JSON.stringify(terrain)+', origin: ['+origin+'], elevation: () => 0 })',
      'const nav = new NavigationTiles3D({ ...ground, ...'+JSON.stringify(actor)+', obstacles: '+JSON.stringify(obstacles)+' },',
      '  '+JSON.stringify(grid)+', '+JSON.stringify(links)+')',
      ...edits.map(([key,p])=>'nav.edit('+key+', '+JSON.stringify(p)+')'),
      'export const route = nav.path('+from+', '+to+')'
    ].join('\n')
    return {path,source}
  } finally {release?.()}
}
