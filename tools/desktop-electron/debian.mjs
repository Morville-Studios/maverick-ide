import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'

// Optional, local Debian build only. No package installation or maintainer scripts.
export function debianControl(id,version){
  if(!/^[a-z][a-z0-9-]{0,47}$/.test(id)||!/^\d+\.\d+\.\d+$/.test(version))
    throw Error('Debian delivery requires a lowercase ID with digits or hyphens and a numeric version.')
  return [
    'Package: maverick-'+id,'Version: '+version,'Architecture: amd64',
    'Section: games','Priority: optional','Maintainer: Local QA <qa@example.invalid>',
    'Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libasound2 | libasound2t64, libgbm1, libxss1, libx11-xcb1',
    'Description: '+id+' local desktop game build',''
  ].join('\n')
}

export function debianPackage(destination,id,version){
  const control=debianControl(id,version)
  if(process.platform!=='linux'||process.arch!=='x64')throw Error('Use a Linux x64 build host.')
  const tool='/usr/bin/dpkg-deb'
  if(!fs.existsSync(tool))throw Error('Debian export requires dpkg-deb on the build host.')
  const base=fs.mkdtempSync(path.join(path.dirname(destination),'debian-'))
  const packageRoot=path.join(base,'root')
  const prefix='/opt/maverick-'+id
  const apps=path.join(packageRoot,'usr/share/applications')
  fs.mkdirSync(path.join(packageRoot,'DEBIAN'),{recursive:true})
  fs.writeFileSync(path.join(packageRoot,'DEBIAN/control'),control)
  fs.cpSync(path.join(destination,'content'),path.join(packageRoot,prefix),{recursive:true})
  fs.mkdirSync(apps,{recursive:true})
  fs.writeFileSync(path.join(apps,'maverick-'+id+'.desktop'),[
    '[Desktop Entry]','Type=Application','Name='+id,'Exec='+prefix+'/'+id,
    'Terminal=false','Categories=Game;',''
  ].join('\n'))
  const file='maverick-'+id+'_'+version+'_amd64.deb'
  const archive=path.join(destination,file)
  execFileSync(tool,['--root-owner-group','--build',packageRoot,archive],{timeout:180000})
  const field=key=>execFileSync(tool,['--field',archive,key],{encoding:'utf8',timeout:30000}).trim()
  if(field('Package')!=='maverick-'+id||field('Version')!==version||field('Architecture')!=='amd64')
    throw Error('Unexpected Debian archive metadata.')
  return file
}
