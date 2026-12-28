'use strict'
// This self-contained check is embedded into generated build configs.
export function checkReleaseFile(name,read){
  const relative=name.replaceAll('\\','/')
  if(/(^|\/)(?:\.maverick-ide|(?:playtest|interaction-preview|scenery-preview|scenario-runner|scenario-service|mcp-registry)\.[cm]?[jt]s|tools\/editor|node_modules|\.git|\.env(?:\..*)?)(\/|$)/i.test(relative))
    throw Error('Development-only file in game output: '+relative)
  if(/\.(?:[cm]?[jt]s|html?|map|json)$/i.test(relative)&&
    /\/__maverick\/ide\/|\/__workspace\b|@modelcontextprotocol\/|tools\/playtest\.mjs|\.maverick-ide\/scenarios\//.test(read()))
    throw Error('Development-only reference in game output: '+relative)
}

