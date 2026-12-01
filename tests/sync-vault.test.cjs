'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const {local,remote} = require('./helpers/pocket-cloud-fixture.cjs');
function indexed() {
  const records = new Map(), log = [];
  let mode = '', created = false;
  const database = {
    objectStoreNames:{contains:()=>created}, createObjectStore(name){created=true;log.push(['create',name]);}, close(){log.push(['close']);},
    transaction(name,permission) {
      log.push(['transaction',name,permission]);
      const transaction = {objectStore:()=>({add:value=>request('add',value),get:id=>request('get',id)})};
      function request(kind,value) {
        const result = {};
        queueMicrotask(()=>{
          if (mode==='quota' || kind==='add' && records.has(value.id)) {
            transaction.error=Error('isolated quota or constraint'); transaction.onabort?.(); return;
          }
          if(kind==='add')records.set(value.id,structuredClone(value));
          result.result=kind==='get'?(mode==='missing'?undefined:structuredClone(records.get(value))):value.id;
          transaction.oncomplete?.();
        });
        return result;
      }
      return transaction;
    }
  };
  return {records,log,mode(value){mode=value;},open(name,version){
    log.push(['open',name,version]); const request={};
    queueMicrotask(()=>{
      if(mode==='blocked'){request.onblocked?.();return;}
      request.result=database;
      if(!created)request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  }};
}
(async()=>{
  const device=local(remote()); device.engine.dispose();
  vm.runInContext(fs.readFileSync('js/sync-vault.js','utf8'),device.context);
  const storage=device.context.PocketEnvironment.requireStorage(), original=JSON.stringify([...device.store]);
  const backend=indexed(), vault=device.context.PocketSyncVault.create({storage,indexedDB:backend,name:'isolated-sync-safety'});
  assert.equal(backend.log.length,0,'loading or constructing a vault must not open any database');
  const payload={version:1,local:{padding:'x'.repeat(1600000)},remote:{padding:'y'.repeat(1600000)},original:[{key:'cognivex-pocket-state',content:'original data'}],meta:null};
  const reference=await vault.save(payload);
  assert.equal(JSON.stringify(await vault.read(reference)),JSON.stringify(payload));
  assert.equal(JSON.stringify(await vault.latest()),JSON.stringify(payload));
  assert.equal(device.store.get('cognivex-pocket-state'),JSON.parse(original).find(([key])=>key==='cognivex-pocket-state')[1]);
  assert.ok(device.store.get('pocket-sync-vault-latest-v1').length<256);
  assert.equal(backend.records.size,1);
  const second=await vault.save(payload);
  assert.notEqual(reference.id,second.id); assert.equal(backend.records.size,2,'safety copies must be immutable');
  await assert.rejects(vault.read({...reference,checksum:'0'.repeat(64)}),/校验失败/);
  backend.records.get(reference.id).text='corrupted';
  await assert.rejects(vault.read(reference),/校验失败/);
  const beforeFailure=JSON.stringify([...device.store]);
  backend.mode('quota'); await assert.rejects(vault.save(payload),/quota/);
  assert.equal(JSON.stringify([...device.store]),beforeFailure);
  backend.mode('missing'); await assert.rejects(vault.save(payload),/缺失/);
  assert.equal(JSON.stringify([...device.store]),beforeFailure);
  backend.mode(''); await vault.close(); await vault.read(second);
  assert.equal(backend.log.filter(([kind])=>kind==='open').length,2);
  const unavailable=device.context.PocketSyncVault.create({storage,indexedDB:null,name:'isolated-unavailable'});
  await assert.rejects(unavailable.save(payload),/无法使用/);
  const blocked=indexed(); blocked.mode('blocked');
  await assert.rejects(device.context.PocketSyncVault.create({storage,indexedDB:blocked,name:'isolated-blocked'}).save(payload),/占用/);
  assert.equal(JSON.stringify([...device.store]),beforeFailure);
  await vault.close();
  console.log('PASS lazy independent safety database, multi-megabyte copies, immutable add/readback/hash, small local pointer only, corruption/quota/readback/blocked/unavailable refusal, reopen and no changes to learning data.');
})().catch(error=>{console.error(error);process.exitCode=1;});
