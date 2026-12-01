'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync('js/environment.js','utf8');
function boot(url, values = new Map()) {
  const context = vm.createContext({URL, location:new URL(url), localStorage:{
    getItem:key=>values.get(key) ?? null, setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)
  }});
  vm.runInContext(source, context); return context;
}
const official='https://metaunit-core.github.io/Cognivex-Pocket/';
const values = new Map([['cognivex-pocket-state','original learning bytes'],['firebase:authUser:old','old auth']]);
let context = boot(official,values);
assert.equal(context.PocketEnvironment.mode,'local-only');
assert.equal(context.PocketEnvironment.firebaseAllowed,false);
assert.throws(()=>context.PocketEnvironment.assertFirebaseAllowed(),/禁止连接/);
assert.equal(values.get('cognivex-pocket-state'),'original learning bytes');
context.PocketEnvironment.setMode('cloud-sync');
assert.equal(context.PocketEnvironment.firebaseAllowed,true);
context = boot(official,values);
assert.equal(context.PocketEnvironment.mode,'cloud-sync');
context.PocketEnvironment.setMode('local-only');
assert.equal(context.PocketEnvironment.firebaseAllowed,false);
assert.throws(()=>context.PocketEnvironment.assertFirebaseAllowed(),/禁止连接/);
assert.equal(values.get('cognivex-pocket-state'),'original learning bytes');
for(const bad of ['{"mode":"cloud-sync"}','broken','{"version":1,"mode":"cloud-sync","authorized":false}']) {
  values.set('pocket-device-mode-v1',bad);
  assert.equal(boot(official,values).PocketEnvironment.firebaseAllowed,false);
}
values.set('pocket-device-mode-v1',JSON.stringify({version:1,mode:'cloud-sync',authorized:true}));
for(const url of ['http://localhost:5500','file:///D:/Pocket/index.html','https://preview.example/']) {
  const local = boot(url,values);
  assert.equal(local.PocketEnvironment.mode,'local-only');
  assert.throws(()=>local.PocketEnvironment.setMode('cloud-sync'));
  assert.equal(local.PocketEnvironment.firebaseAllowed,false);
}
console.log('PASS device-local explicit authorization, production safe default, mode persistence and switching, legacy data unchanged, malformed mode fail-closed, desktop/test forced local-only.');
