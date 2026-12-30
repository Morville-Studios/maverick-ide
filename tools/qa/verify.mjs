import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Each mixed command keeps its full default path locally. Its portable pass
// stops before a browser is opened, with the same build and fixture checks.
export const mixed = ['test:pilots','verify:delivery','verify:mcp','verify:player','verify:starters']
export const suites = {
  ci: ['lint','typecheck','test','verify:ide-journey','verify:ide-wizard','verify:ide-frame',
    'verify:ide-map','verify:ide-menu',...mixed],
  graphics: [...mixed,'verify:room','verify:workspace','verify:room-starter','test:studios']
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const suite=process.argv[2]
  if(!Object.hasOwn(suites,suite)||!process.env.npm_execpath)throw Error('Use npm run verify:ci or npm run verify:graphics')
  if(suite==='graphics'&&process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted')
    throw Error('Run graphics checks locally on controlled hardware.')
  const failures=[]
  for(const name of suites[suite]){
    const portable=suite==='ci'
    console.log('Verification',suite,name)
    try{
      execFileSync(process.execPath,[process.env.npm_execpath,'run',name],{
        stdio:'inherit',env:{...process.env,MAVERICK_QA_PORTABLE:portable?'1':'0'}
      })
    }catch{failures.push(name)}
  }
  if(failures.length)throw Error('Failed '+suite+' checks: '+failures.join(', '))
  console.log('PASS',suite,suites[suite].length,'commands')
}
