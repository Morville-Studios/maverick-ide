// Optional local Claude Code connection check, without prompts or model turns.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'

export function verifyClaude(root){
  const binary=process.env.MAVERICK_VERIFY_CLAUDE
  if(!binary||!path.isAbsolute(binary))throw Error('Set MAVERICK_VERIFY_CLAUDE to an installed Claude Code executable.')
  const game=fs.realpathSync(root)
  if(!/^mcp-[\w-]+[\\/]game$/.test(path.relative(fs.realpathSync('.artifacts'),game)))
    throw Error('Use a disposable verify:mcp game.')
  const home=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'claude-check-')))
  const cwd=path.join(home,'empty')
  fs.mkdirSync(cwd)
  const env={CLAUDE_CONFIG_DIR:home,HOME:home,USERPROFILE:home,APPDATA:home,LOCALAPPDATA:home,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',ANTHROPIC_BASE_URL:'http://127.0.0.1:1',NO_COLOR:'1'}
  for(const key of ['SystemRoot','PATH','PATHEXT','TEMP','TMP','ComSpec'])
    if(process.env[key])env[key]=process.env[key]
  const run=(...args)=>execFileSync(binary,args,{env,cwd,encoding:'utf8',windowsHide:true,timeout:60000})
  try{
    const args=[fileURLToPath(new URL('../mcp.mjs',import.meta.url)),'--project',game,'--test-receipts',home]
    const mcpServers={maverick_ide:{type:'stdio',command:process.execPath,args}}
    const projects={[cwd.replaceAll('\\','/')]:{hasTrustDialogAccepted:true}}
    fs.writeFileSync(path.join(home,'.claude.json'),JSON.stringify({projects,mcpServers}),{flag:'wx'})
    const version=run('--version').trim()
    const log=path.join(home,'discovery.jsonl')
    let original
    for(const mode of ['default','legacy']){
      if(mode==='legacy')env.MCP_PROTOCOL_NEGOTIATION='legacy'
      const status=run('mcp','get','maverick_ide')
      assert.match(status,/Status:\s*(?:[✓√]\s*)?Connected\s*$/m)
      assert.doesNotMatch(status,/tools fetch failed|pending approval|not checked/i)
      const receipt=fs.readFileSync(log,'utf8').trim().split('\n').at(-1)
      fs.unlinkSync(log)
      const {protocol,tools}=JSON.parse(receipt)
      assert.ok(protocol&&tools.includes('maverick_ide.inspect_project'))
      assert.ok(!tools.includes('maverick_ide.apply_bundle')&&!tools.includes('maverick_ide.run_check'))
      if(original){
        assert.deepEqual(tools,original)
        assert.ok(protocol<'2026-07-28')
      }
      original=tools
      console.log('PASS Claude Code local read-only MCP discovery',version,mode,protocol,tools.length)
    }
  }finally{fs.rmSync(home,{recursive:true,force:true,maxRetries:5})}
}
