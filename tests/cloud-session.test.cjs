'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = fs.readFileSync('js/cloud-session.js','utf8');
async function setup() {
  const keys = ['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
  const values = new Map(keys.map(key=>[key,'{}']));
  let meta = {uid:'isolated',revision:14,generation:'generation',snapshotId:'snapshot',base:JSON.stringify(keys.map(key=>[key,'{}']))};
  values.set('pocket-device-sync-v1',JSON.stringify(meta));
  let head = {uid:meta.uid,generation:meta.generation,revision:14,snapshotId:'snapshot',dataHash:'a'.repeat(64)};
  let mode='cloud-sync',account='signed-in',online=true,reads=0,fail=false,position=false,watcher,clock=100,hang=false;
  const timers=new Map();let timerId=0;
  const store={getItem:key=>values.get(key)??null};
  const context={console,performance:{now:()=>clock},navigator:{get onLine(){return online;}},
    setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
    document:{addEventListener(){},body:null},addEventListener(){},
    PocketEnvironment:{requireStorage:()=>store,get mode(){return mode;}},
    PocketLearningContinuation:{archivePending:async()=>position},
    PocketDeviceCloud:{accountStatus:()=>({state:account}),dataStatus:()=>({state:'ready'}),
      async learningHead(){reads++;if(hang)await new Promise(()=>{});if(fail)throw Error('isolated offline');return {uid:'isolated',head:{...head},generation:{uid:'isolated',protocolVersion:3,rulesVerified:true,generation:head.generation,lastRevision:head.revision}};},
      watchLearningHead(fn){watcher=fn;return()=>{watcher=null;};}}};
  context.globalThis=context;vm.createContext(context);vm.runInContext(source,context);
  return {gate:context.PocketCloudSession,values,keys,timers,get reads(){return reads;},meta,
    cloud(){head={...head,revision:15,snapshotId:'next'};},watch(){watcher?.(head);},expire(){clock+=6000;},mode(value){mode=value;},account(value){account=value;},offline(){online=false;},fail(){fail=true;},hang(){hang=true;},position(){position=true;}};
}
(async()=>{
  let test=await setup();await test.gate.check();assert.equal(test.gate.state().kind,'ready');test.gate.assertWrite(test.keys[0]);
  test.values.set(test.keys[0],'local');await test.gate.check();assert.equal(test.gate.state().kind,'ready');
  test.cloud();await test.gate.check();assert.equal(test.gate.state().kind,'conflict');assert.throws(()=>test.gate.assertWrite(test.keys[0]),/暂停/);
  test=await setup();test.cloud();await test.gate.check();assert.equal(test.gate.state().kind,'newer');assert.throws(()=>test.gate.assertWrite(test.keys[1]),/暂停/);
  test.gate.restore(()=>test.gate.assertWrite(test.keys[0]));assert.throws(()=>test.gate.assertWrite(test.keys[0]),/暂停/);
  test.meta.revision=15;test.meta.snapshotId='next';test.values.set('pocket-device-sync-v1',JSON.stringify(test.meta));test.gate.invalidate();await test.gate.check();assert.equal(test.gate.state().kind,'ready');
  test.expire();assert.throws(()=>test.gate.assertWrite(test.keys[0]),/暂停/);await test.gate.check();test.gate.assertWrite(test.keys[0]);
  test.values.set('pocket-device-sync-journal-v1','{}');await test.gate.check();assert.equal(test.gate.state().kind,'protected');
  test=await setup();test.position();test.cloud();await test.gate.check();assert.equal(test.gate.state().kind,'conflict');
  test=await setup();test.offline();await test.gate.check();assert.throws(()=>test.gate.assertWrite(test.keys[0]));
  test=await setup();test.account('loading');await test.gate.check();assert.equal(test.reads,0);assert.equal(test.gate.state().kind,'unknown');
  test=await setup();test.hang();const task=test.gate.check(),duplicate=test.gate.check();assert.equal(test.reads,1);for(const timer of test.timers.values())timer();await Promise.all([task,duplicate]);assert.match(test.gate.state().reason,/超时/);
  test=await setup();await test.gate.check();test.cloud();test.watch();for(const timer of [...test.timers.values()])timer();await new Promise(resolve=>setImmediate(resolve));assert.equal(test.gate.state().kind,'newer');
  test=await setup();test.mode('local-only');await test.gate.check();test.gate.assertWrite(test.keys[0]);assert.equal(test.reads,0);
  console.log('PASS version fence: unchanged/local-only changes/new cloud/both changes; lease expiry; fresh baseline; transactions; position; auth; timeout/coalescing; live head; local-only zero requests; scoped restore ends synchronously.');
})().catch(error=>{console.error(error);process.exitCode=1;});
