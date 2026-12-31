// Windows-only, offline synthetic game. No IPC, debugging port or test code in the shell.
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {temporaryScope} from './temporary.mjs'
import {stopChild} from '../browser-session.mjs'
import {bundleDesktop} from '../desktop-electron/build.mjs'
import {desktopPlan} from '../desktop-electron/targets.mjs'
import {inventory} from '../delivery.mjs'

assert.notEqual(process.env.MAVERICK_QA_PORTABLE,'1')
assert.notEqual(process.env.RUNNER_ENVIRONMENT,'github-hosted')
const plan=desktopPlan('windows-bundled',{author:'QA'},null)
const id='mavqa-'+randomUUID()
const profile=path.join(process.env.APPDATA,'MaverickGames',id)
assert.ok(!fs.existsSync(profile))
const temporary=temporaryScope()
fs.mkdirSync('.artifacts',{recursive:true})
const base=temporary.directory(path.resolve('.artifacts/desktop-relaunch-'))
function build(number){
  const destination=path.join(base,'release'+number)
  const snapshot=new Map([
    ['index.html',Buffer.from('<title>Loading</title><canvas></canvas><script src="game.js"></script>')],
    ['game.js',Buffer.from(`
      const score=Number(localStorage.getItem('score')||0)+1
      const gl=document.querySelector('canvas').getContext('webgl2')
      if(!gl || typeof require!=='undefined' || typeof process!=='undefined') throw Error('Unexpected environment')
      gl.clearColor(0,0.4,0,1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.finish()
      const pixel=new Uint8Array(4)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      if(pixel[1]!==102) throw Error('Unexpected framebuffer')
      localStorage.setItem('score',String(score))
      document.title='QA-'+${number}+'-'+score
    `)]
  ])
  const web=[...snapshot].map(([path,bytes])=>({path,bytes:bytes.length,
    sha256:createHash('sha256').update(bytes).digest('hex')}))
  const runtime=bundleDesktop({plan,projectId:id,title:'Offline test',author:plan.author,
    version:'1.0.'+number,snapshot,web,destination})
  fs.writeFileSync(path.join(destination,'content','THIRD-PARTY.txt'),'Private test fixture')
  const receipt={projectId:id,runtime,executable:'content/'+runtime.executable,files:inventory(destination),
    buildId:createHash('sha256').update(JSON.stringify(web)).digest('hex')}
  fs.writeFileSync(path.join(destination,'delivery.json'),JSON.stringify(receipt))
  fs.copyFileSync(new URL('../desktop-electron/install.ps1',import.meta.url),path.join(destination,'install.ps1'))
  return destination
}
function install(folder,root){
  const exe=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',
    path.join(folder,'install.ps1'),'-Destination',root],{encoding:'utf8',timeout:180000,windowsHide:true}).trim()
  assert.equal(path.dirname(path.dirname(exe)),root)
  assert.equal(path.basename(exe),id+'.exe')
  return exe
}
async function launch(exe,expected){
  const child=spawn(exe,[],{cwd:path.dirname(exe),windowsHide:true,stdio:'ignore'})
  const closed=once(child,'close')
  try{
    await once(child,'spawn')
    const poll=`Add-Type -Namespace QA -Name Window -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode)]
public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder title, int n);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool EnumThreadWindows(int thread, Callback cb, IntPtr p);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool PostMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
public delegate bool Callback(IntPtr h, IntPtr p);
public static string Read(int pid) {
  string title="";
  foreach(System.Diagnostics.ProcessThread thread in System.Diagnostics.Process.GetProcessById(pid).Threads) {
    EnumThreadWindows(thread.Id,delegate(IntPtr h,IntPtr p){
      var text=new System.Text.StringBuilder(256);
      GetWindowText(h,text,256);
      if(text.ToString().StartsWith("QA-")) {
        title=text.ToString();
        PostMessage(h,16,IntPtr.Zero,IntPtr.Zero);
        return false;
      }
      return true;
    },IntPtr.Zero);
    if(title!="")break;
  }
  return title;
}
'@
    $ErrorActionPreference='Stop'
    for($i=0;$i -lt 150;$i++){
      $title=[QA.Window]::Read(${child.pid})
      if($title){ Write-Output $title; exit 0 }
      Start-Sleep -Milliseconds 200
    }
    throw 'No QA window'`
    const title=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',poll],
      {encoding:'utf8',windowsHide:true,timeout:60000}).trim()
    assert.equal(title,expected)
    assert.equal((await Promise.race([closed,wait(20000,[],{ref:false})]))[0],0)
    console.log('PASS direct launch, WebGL2, isolated renderer, normal quit',title)
  }finally{await stopChild(child)}
}
try{
  const first=build(1)
  const installs=temporaryScope()
  const root=installs.directory(path.join(base,'installed-'))
  const original=install(first,root)
  await launch(original,'QA-1-1')
  await launch(original,'QA-1-2')
  const updated=install(build(2),root)
  await launch(updated,'QA-2-3')
  await launch(original,'QA-1-4')
  installs.dispose()
  assert.equal(fs.existsSync(root),false)
  assert.ok(fs.existsSync(profile))
  const fresh=install(first,base)
  await launch(fresh,'QA-1-5')
  console.log('PASS shared save through relaunch, update, rollback, folder removal and reinstall')
}finally{
  try{
    if(fs.existsSync(profile)){
      assert.equal(fs.realpathSync(profile),profile)
      assert.equal(path.basename(profile),id)
      fs.rmSync(profile,{recursive:true,maxRetries:5,retryDelay:300})
    }
  }finally{temporary.dispose()}
}
