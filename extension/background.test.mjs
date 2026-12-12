import assert from 'node:assert/strict';
import test from 'node:test';
import {webcrypto} from 'node:crypto';

test('Selection menus only transfer selected text to the matching window',async t=>{
  const handlers = {}, menus = [], actions = [], pending = {};
  const event = key=>({addListener:fn=>{ handlers[key] = fn; }});
  let reject = false;
  const removed = [];
  globalThis.crypto ??= webcrypto;
  globalThis.chrome = {
    runtime:{onInstalled:event('install'),onStartup:event('startup')},
    contextMenus:{removeAll:async()=>{ menus.length=0; },create:item=>menus.push(item),onClicked:event('selection')},
    windows:{onRemoved:event('close')},
    sidePanel:{
      setPanelBehavior:async opts=>assert.equal(opts.openPanelOnActionClick,true),
      open:async ({windowId})=>{actions.push('open '+windowId); if (reject) throw Error('No panel');},
    },
    storage:{
      local:{remove:async key=>removed.push(key)},
      session:{
        set:async data=>{actions.push('transfer');Object.assign(pending,data);},
        get:async()=>pending,
        remove:async keys=>{for (const key of [keys].flat()) delete pending[key];},
      },
    },
  };
  t.after(()=>{delete globalThis.chrome;});
  await import('./background.js');
  await handlers.install();
  await handlers.install();
  assert.equal(menus.length,4);
  assert.equal(new Set(menus.map(m=>m.id)).size,4);
  assert.ok(menus.every(m=>m.contexts.join()==='selection'));
  assert.ok(removed.includes('flawgatePendingSelection'));
  const send = (id,windowId)=>handlers.selection({
    menuItemId:id,selectionText:'  Requested text  ',pageUrl:'https://example.invalid/private',
  },{windowId,title:'Private title',url:'https://example.invalid/private'});
  await send('unrelated',7);
  assert.deepEqual(actions,[]);
  for (const {id} of menus) await send(id,7);
  assert.deepEqual(actions.slice(0,2),['open 7','transfer']);
  assert.deepEqual(Object.values(pending).map(p=>p.mode),['request','reply','audit','grade']);
  for (const [key,payload] of Object.entries(pending)) {
    assert.ok(key.startsWith('flawgate:selection:7:'));
    assert.deepEqual(Object.keys(payload).sort(),['mode','selectedText','timestamp']);
    assert.equal(payload.selectedText,'Requested text');
  }
  await send('flawgate-request',8);
  await handlers.close(7);
  assert.equal(Object.keys(pending).length,1);
  assert.ok(Object.keys(pending)[0].startsWith('flawgate:selection:8:'));
  reject=true;
  await send('flawgate-reply',10);
  assert.equal(Object.keys(pending).length,1);
});
