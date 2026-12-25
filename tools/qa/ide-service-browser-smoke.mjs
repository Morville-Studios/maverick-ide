import assert from 'node:assert/strict';
import {studioCheck,navigate} from './serve-ide-smoke.mjs'

await studioCheck('service',async ({origin,socket})=>{
    const pending = new Map(); let serial = 0; const exceptions = [];
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
      if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
    };
    const send = (method, params = {}) => new Promise(resolve => { const id = ++serial; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); });
    await send('Runtime.enable');
    await send('Page.enable');
    await navigate(send,origin+'/tools/editor/sprite-studio.html');
    const result = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true,
      expression: `(async () => {
        const { showIdeGates } = await import('/tools/editor/ide-service.mjs');
        const projectStatus = await (await fetch('/__maverick/ide/status')).json();
        await showIdeGates({ index: { projectId: projectStatus.projectId }, revision: projectStatus.revision });
        const buttons = [...document.querySelectorAll('#ide-gates button')].map(item => item.textContent);
        document.querySelector('#ide-gates button').click();
        for (let i = 0; i < 50; i++) {
          await new Promise(resolve => setTimeout(resolve, 100));
          if (document.querySelector('#ide-gate-output')?.textContent?.includes('passed')) break;
        }
        return { buttons, output: document.querySelector('#ide-gate-output')?.textContent,
          title: document.title, scriptLoaded: typeof document.querySelector('#save')?.onclick === 'function' };
      })()` });
  
    if (result.result?.exceptionDetails) throw new Error(result.result.exceptionDetails.text);
    const value = result.result?.result?.value;
    assert.deepEqual(value?.buttons, ['Check', 'Typecheck', 'Test', 'Build', 'Export web ZIP', 'Recover']);
    assert.match(value?.output ?? '', /Managed project check passed/);
    assert.equal(value?.scriptLoaded, true);
    assert.deepEqual(exceptions, []);
    console.log(`Edge IDE gate interaction passed: ${value.title}`);
})
