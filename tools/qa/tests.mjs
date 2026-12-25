import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const files=['tools/editor/test','packages/create-maverick/test'].flatMap(dir=>fs.readdirSync(dir).filter(n=>n.includes('.test.')).map(n=>dir+'/'+n))
execFileSync(process.execPath,['--test',...files],{stdio:'inherit'})
