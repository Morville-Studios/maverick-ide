import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url)
import {studioCheck,navigate} from './serve-ide-smoke.mjs'

await studioCheck('assets',async ({root:game,origin,socket})=>{
  const files = [];
  function collect(dir, prefix) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const relative = `${prefix}/${entry.name}`, full = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(full, relative);
      else files.push({ path: relative, base64: fs.readFileSync(full).toString('base64') });
    }
  }
  collect(path.join(game, 'src/content'), 'src/content');
  files.push({ path: 'maverick.project.json', base64: fs.readFileSync(path.join(game, 'maverick.project.json')).toString('base64') });
  const fixtures = [
    ['spritesheet', 'asset-qa-sheet', 'sheet.png', 'image/png', require('../../packages/create-maverick/test/png-fixture.cjs').makePng()],
    ['sound', 'asset-qa-sound', 'sound.wav', 'audio/wav', require('../../packages/create-maverick/test/wav-fixture.cjs').makeWav()],
    ['font', 'asset-qa-font', 'font.ttf', 'font/ttf', require('../../packages/create-maverick/test/ttf-fixture.cjs').makeTtf()],
  ].map(([kind,id,name,type,bytes]) => ({kind,id,name,type,base64: bytes.toString('base64')}));
  let serial = 0; const pending = new Map(), errors = [];
  socket.onmessage = event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text); if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); } };
  function send(method, params = {}) { return new Promise(resolve => { const id = ++serial; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); }); }
    await send('Runtime.enable'); await send('Page.enable');
    await navigate(send,`${origin}/tools/editor/project-browser.html`);
    const result = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('asset-qa', {create:true});
      async function write(path, base64) { const parts = path.split('/'); let dir = folder; for (const part of parts.slice(0,-1)) dir = await dir.getDirectoryHandle(part,{create:true}); const out = await (await dir.getFileHandle(parts.at(-1),{create:true})).createWritable(); await out.write(Uint8Array.from(atob(base64), c => c.charCodeAt(0))); await out.close(); }
      async function remove(path) { const parts = path.split('/'); let dir = folder; for (const part of parts.slice(0,-1)) dir = await dir.getDirectoryHandle(part); await dir.removeEntry(parts.at(-1)); }
      for (const file of ${JSON.stringify(files)}) await write(file.path,file.base64);
      window.showDirectoryPicker = async () => folder;
      const native = window.fetch.bind(window); window.fetch = async (input, options) => { const response = await native(input,options); if (String(input).endsWith('/apply') && response.ok) { const bundle = JSON.parse(options.body); for (const item of bundle.writes) await write(item.path,item.contentBase64); for (const item of bundle.deletes) await remove(item); await write('maverick.project.json',btoa(unescape(encodeURIComponent(JSON.stringify(bundle.index,null,2)+'\\n')))); } return response; };
      const status = document.getElementById('status');
      async function wait(text) { for (let i=0;i<200;i++) { if (status.textContent.includes(text)) return; if (status.classList.contains('error')) throw Error(status.textContent); await new Promise(r=>setTimeout(r,50)); } throw Error('Timeout: '+status.textContent); }
      document.getElementById('open-folder').click(); await wait('schema v6');
      for (const asset of ${JSON.stringify(fixtures)}) {
        const kind = document.getElementById('asset-kind'); kind.value=asset.kind; kind.dispatchEvent(new Event('change'));
        document.getElementById('asset-id').value=asset.id; document.getElementById('asset-license').value='In house';
        const transfer = new DataTransfer(); transfer.items.add(new File([Uint8Array.from(atob(asset.base64),c=>c.charCodeAt(0))],asset.name,{type:asset.type})); document.getElementById('asset-file').files=transfer.files;
        document.getElementById('import-asset').requestSubmit(); await wait('Saved '+asset.kind+'-'+asset.id+' to project.');
        const card = [...document.querySelectorAll('#resources .resource')].find(x=>x.querySelector('h2').textContent===asset.kind+':'+asset.id);
        if (!card || !card.textContent.includes('In house')) throw Error('Missing asset metadata');
        window.prompt = () => 'archive/'+asset.name; card.querySelector('button').click(); await wait('Saved '+asset.kind+'-'+asset.id+'-move to project.');
      }
      document.getElementById('open-folder').click(); await wait('schema v6'); return document.getElementById('resources').textContent;
    })()` });
    if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.exception?.description ?? result.result.exceptionDetails.text);
    for (const asset of fixtures) assert.match(result.result.result.value, new RegExp(`archive/${asset.name}`));
    require('./project.cjs').validate(game);
    assert.deepEqual(errors, []);
    console.log(`Asset browser workflow passed: ${game}`);
})
