import fs from 'node:fs'
import {readSkills} from './skill-session.mjs'
import {registry} from './mcp-registry.mjs'
import {fileURLToPath} from 'node:url'

export function inventory(){
  const pkg=JSON.parse(fs.readFileSync('package.json'))
  const session=registry({root:process.cwd(),write:true,execute:true,playtest:true,cast:{},cinematic:{},control:()=>{throw Error('Inventory only.')},output:process.cwd()})
  const creator=registry({root:process.cwd(),create:true,write:true})
  const tools=[...session.tools(),...creator.tools()]
  creator.close()
  session.close()
  const ids=new Set(tools.map(t=>t.name))
  if(ids.size!==tools.length||tools.some(t=>t._meta['maverick/version']!==pkg.version))throw Error('Duplicate or stale registry entry')
  const skills=readSkills().map(({source,...entry})=>{
    if(entry.uses.some(id=>!ids.has(id)))throw Error('Unknown tool in '+entry.file)
    return entry
  })
  return {version:pkg.version,introduced:'0.17.0',owner:'Maverick IDE',milestone:'A5',status:'experimental',
    sdk:{server:pkg.dependencies['@modelcontextprotocol/server'],client:pkg.devDependencies['@modelcontextprotocol/client']},node:pkg.engines.node,compatibility:'Managed project with installed engine and tool-specific grants',
    entry:'tools/mcp.mjs',registry:'tools/mcp-registry.mjs',fixture:'tools/qa/mcp.mjs',
    usage:'Local tool-usage.jsonl. Missing evidence is unknown. Skill execution requires a separate receipt.',tools,skills}
}
if(process.argv[1]===fileURLToPath(import.meta.url))fs.writeFileSync('docs/mcp-inventory.json',JSON.stringify(inventory(),null,2)+'\n')
