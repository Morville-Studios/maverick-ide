import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'

const engine='@morvillestudios/maverick'

// Resolve the same package as the project. The package.json subpath is private.
export function projectEngine(root){
  const entry=createRequire(path.join(root,'package.json')).resolve(engine)
  for(let dir=path.dirname(entry);dir!==path.dirname(dir);dir=path.dirname(dir)){
    const file=path.join(dir,'package.json')
    if(!fs.existsSync(file))continue
    const manifest=JSON.parse(fs.readFileSync(file,'utf8'))
    if(manifest.name===engine)return {dir,manifest}
  }
  throw Error('Cannot locate the installed Maverick manifest')
}

export async function inventory({dir,manifest}){
  const {default:ts}=await import('typescript')
  const entries=Object.entries(manifest.exports??{}).flatMap(([key,value])=>{
    const types=value.types??value.import?.types??value.require?.types
    return types ? [{specifier:engine+key.slice(1),file:path.resolve(dir,types)}] : []
  })
  const program=ts.createProgram(entries.map(e=>e.file),{types:[],noLib:true,moduleResolution:ts.ModuleResolutionKind.Bundler})
  const checker=program.getTypeChecker()
  const modules=entries.map(({specifier,file})=>{
    const source=program.getSourceFile(file)
    const mod=source&&checker.getSymbolAtLocation(source)
    const members=mod?checker.getExportsOfModule(mod).map(symbol=>{
      const target=symbol.flags&ts.SymbolFlags.Alias?checker.getAliasedSymbol(symbol):symbol
      const description=ts.displayPartsToString(target.getDocumentationComment(checker))
      return {name:symbol.name,typeOnly:!(target.flags&ts.SymbolFlags.Value),description}
    }).sort((a,b)=>a.name.localeCompare(b.name)):[]
    return {specifier,members}
  })
  return {version:manifest.version,modules}
}
