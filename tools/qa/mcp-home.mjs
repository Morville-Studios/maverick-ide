import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {temporaryScope} from './temporary.mjs'

// Keep client configuration and receipts out of both the game and the user's
// profile. Include setup in the lifetime, even when no client starts.
export async function withClientHome(root,client,run){
  const base=fs.realpathSync('.artifacts')
  const game=fs.realpathSync(root)
  if(!/^mcp-[\w-]+[\\/]game$/.test(path.relative(base,game)))throw Error('Use a disposable verify:mcp game.')
  const scope=temporaryScope()
  let failure
  try{
    const prefix=client==='claude' ? path.join(fs.realpathSync(os.tmpdir()),'claude-check-')
      : path.join(path.dirname(game),'codex-check-')
    const home=scope.directory(prefix)
    return await run(game,home)
  }catch(error){
    failure=error
    throw error
  }finally{
    // A client can release its process handle before Windows releases the
    // working directory. Recheck ownership on every bounded retry.
    // Windows can retain the app-server's temporary plugins-clone directory.
    const deadline=Date.now()+(process.platform==='win32'?60000:12000)
    for(;;){
      try{scope.dispose();break}
      catch(error){
        if(Date.now()>=deadline||!error.errors?.every(e=>['EBUSY','EPERM','ENOTEMPTY'].includes(e.code))){
          if(failure)throw new AggregateError([failure,error],'MCP client and cleanup failed')
          throw error
        }
        await wait(250)
      }
    }
  }
}
