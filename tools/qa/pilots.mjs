import {execFileSync} from 'node:child_process'
for(const id of ['management','circus','kungfu']){
  execFileSync(process.execPath,['tools/qa/ide-packed-pilot.mjs',id],{stdio:'inherit'})
}
