import {examples} from '../editor/engine-examples.mjs'
import assert from 'node:assert/strict';
import {studioCheck,navigate} from './serve-ide-smoke.mjs'

await studioCheck('hosted',async ({origin,socket})=>{
  let serial = 0;
  const pending = new Map(), errors = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  function send(method, params = {}) { return new Promise(resolve => { const id = ++serial; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); }); }
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await navigate(send,origin+'/tools/editor/sprite-studio.html');
  const result = await send('Runtime.evaluate', { expression: `(() => ({ title: document.title, initialized: typeof document.getElementById('open').onclick === 'function',
    preview: Boolean(document.getElementById('runtime-preview')),
    status: (()=>{ document.getElementById('preview-scale').dispatchEvent(new Event('input')); return document.getElementById('runtime-preview-info').textContent; })(),
    resources: performance.getEntriesByType('resource').map(item => item.name).filter(name => name.includes('/tools/editor/')) }))()`, returnByValue: true });

  if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.exception?.description ?? result.result.exceptionDetails.text);
  const page = result.result?.result?.value;
  assert.equal(page.initialized,true);
  assert.match(page.status, /Select a PNG frame/);
  assert.equal(page.preview, true);
  assert.equal((await (await fetch(origin+'/__maverick/ide/status')).json()).projectId,'studio-smoke');
  await navigate(send,origin+'/tools/editor/engine-guide.html');
  const guide = await send('Runtime.evaluate',{awaitPromise:true,expression: `(async () => {
    for(let i=0;i<150&&!document.querySelector('#results details');i++)await new Promise(r=>setTimeout(r,100))
    if(document.querySelectorAll('#examples details').length!==${examples.length})throw Error('Missing typed game examples')
    const search=document.querySelector('#search')
    search.value='createGraphicsSession3D'
    search.dispatchEvent(new Event('input'))
    return document.querySelector('#results').textContent
  })()`, returnByValue:true})
  if(guide.result.exceptionDetails)throw Error(guide.result.exceptionDetails.exception.description)
  assert.match(guide.result.result.value,/createGraphicsSession3D.*@morvillestudios\/maverick\/production/)
  async function localFile(selector,data,action) {
    const evaluation=await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const input=document.querySelector(${JSON.stringify(selector)})
      const transfer=new DataTransfer()
      transfer.items.add(new File([${JSON.stringify(JSON.stringify(data))}],'sample.json',{type:'application/json'}))
      input.files=transfer.files
      return await (${action.toString()})(input)
    })()`})
    if(evaluation.result.exceptionDetails)throw Error(evaluation.result.exceptionDetails.exception.description)
    return evaluation.result.result.value
  }
  const replay=await localFile('#source',{version:1,stepSeconds:1/60,checkpoints:[{tick:0,state:{score:17}}],frames:[]},
    async input=>{await input.onchange();return document.querySelector('#details').textContent})
  assert.match(replay,/"score": 17/)
  await navigate(send,origin+'/tools/editor/map-studio.html')
  const tiled=await localFile('#import-file',{type:'map',orientation:'hexagonal',width:1,height:1,
    tilewidth:48,tileheight:48,layers:[{name:'field',type:'tilelayer',width:1,height:1,data:[1]}]},async()=>{
      await document.querySelector('#tmj-open').onclick()
      const canvas=document.querySelector('#tmj-grid'),rect=canvas.getBoundingClientRect()
      canvas.onclick({clientX:rect.left+rect.width/4,clientY:rect.top+rect.height/2})
      const label=document.querySelector('#tmj-info').textContent
      document.querySelector('#tmj-undo').click()
      return [label,document.querySelector('#tmj-info').textContent]
    })
  assert.match(tiled[0],/hexagonal.*edited/)
  assert.doesNotMatch(tiled[1],/edited/)
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ page, errors }, null, 2));
})
