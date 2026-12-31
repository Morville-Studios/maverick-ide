// Shared by the Projects hub, MCP schema and build service.
export const desktopTargets = {
  windows: {platform:'win32', label:'Windows', architectures:['x64'], data:'%APPDATA%'},
  linux: {platform:'linux', label:'Linux', architectures:['x64'], data:'$XDG_CONFIG_HOME (default ~/.config)'},
  macos: {platform:'darwin', label:'macOS', architectures:['arm64','x64'], data:'~/Library/Application Support'}
}
export const deliveryTargets = ['web','windows','linux','mobile','linux-deb',
  ...Object.keys(desktopTargets).map(name=>name+'-bundled')]

export function desktopPlan(target,game,steam,platform=process.platform,arch=process.arch,publisher){
  if(!deliveryTargets.includes(target))throw Error('Choose a supported release target.')
  if(target==='web'||target==='mobile')return null
  const os=target.replace(/-(bundled|deb)$/,'')
  const requested=game.maverick?.desktopRuntime
  if(requested && requested!=='bundled')throw Error('Unknown desktop runtime. Review the game settings.')
  if(!requested&&os===target)return null
  if(steam)throw Error('Bundled desktop export does not support Steam preview.')
  const host=desktopTargets[os]
  if(host.platform!==platform||!host.architectures.includes(arch))
    throw Error('Bundled export requires a '+host.label+' '+host.architectures.join(' or ')+' build host. No browser fallback.')
  const author=game.maverick?.publisher??(typeof game.author==='string'?game.author:game.author?.name)??publisher
  if(typeof author!=='string'||!author.trim()||author.length>96)
    throw Error('Provide a publisher or set maverick.publisher in the game package.json.')
  return {...host,os,arch,author,title:game.maverick?.title,debian:target==='linux-deb'}
}
