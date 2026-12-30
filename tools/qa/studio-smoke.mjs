import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Keep individual probes reproducible and run browser processes serially.
const probes={
  cleanup:'browser-cleanup',
  ac1:'browser-ac1-smoke',
  ac2:'browser-ac2-smoke',
  ac3:'browser-ac3-smoke',
  code:'browser-code-studio-smoke',
  generated:'browser-generated-editor-smoke',
  service:'ide-service-vite-smoke',
  gates:'ide-service-browser-smoke',
  assets:'browser-asset-workflow',
  lighting:'browser-lighting-authoring',
  workspace:'browser-ide-workspace'
}
const names=process.argv.slice(2)
const flags=typeof WebSocket==='undefined'?['--experimental-websocket']:[]
for(const name of names.length?names:Object.keys(probes)){
  if(!Object.hasOwn(probes,name))throw Error('Choose '+Object.keys(probes).join(', '))
  console.log('Studio check',name)
  const file=fileURLToPath(new URL('./'+probes[name]+'.mjs',import.meta.url))
  execFileSync(process.execPath,[...flags,file],{stdio:'inherit',timeout:300000})
}
