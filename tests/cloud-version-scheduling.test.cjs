'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/cloud-session.js','utf8');
const before=process.env.POCKET_SESSION_BASELINE;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function fixture(code=source,delay=10) {
  const keys=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
  const values=new Map(keys.map(key=>[key,'{}']));
  const meta={uid:'test',generation:'generation',revision:14,snapshotId:'snapshot',base:JSON.stringify(keys.map(key=>[key,'{}']))};
  values.set('pocket-device-sync-v1',JSON.stringify(meta));
  let clock=100,reads=0,reminders=0,handler,mode='cloud-sync',account='signed-in',head={uid:'test',generation:'generation',revision:14,snapshotId:'snapshot',dataHash:'a'.repeat(64)};
  const listeners={},events={},timers=new Map();let nextTimer=0,virtual=false,fetcher;
  const context={console,performance:{now:()=>clock},navigator:{onLine:true},
    setTimeout(fn,ms){if(!virtual)return setTimeout(fn,ms);timers.set(++nextTimer,{fn,ms});return nextTimer;},
    clearTimeout(id){if(virtual)timers.delete(id);else clearTimeout(id);},
    addEventListener(name,fn){(events[name]??=[]).push(fn);},
    document:{body:null,addEventListener(name,fn){listeners[name]=fn;}},
    PocketEnvironment:{requireStorage:()=>({getItem:key=>values.get(key)??null}),get mode(){return mode;}},
    PocketLearningContinuation:{archivePending:async()=>false},
    PocketDeviceCloud:{accountStatus:()=>({state:account}),dataStatus:()=>({state:'ready'}),
      requestSync(){reminders++;},watchLearningHead(fn){handler=fn;return()=>{handler=null;};}}
  };
  context.globalThis=context;vm.createContext(context);vm.runInContext(code,context);
  const gate=context.PocketCloudSession;
  async function read(){reads++;if(fetcher)return fetcher();await pause(delay);return {uid:'test',head:{...head},generation:{uid:'test',generation:head.generation,lastRevision:head.revision,protocolVersion:3,rulesVerified:true}};}
  function shared(){return gate.readVersion({uid:meta.uid,generation:meta.generation,scope:1,read,current:()=>mode==='cloud-sync'&&account==='signed-in'});}
  context.PocketDeviceCloud.learningHead=gate.readVersion?shared:read;
  return {gate,values,meta,keys,context,listeners,timers,shared,read,
    get reads(){return reads;},get reminders(){return reminders;},
    virtual(){virtual=true;},fetch(fn){fetcher=fn;},expire(){clock+=5001;},
    mode(value){mode=value;},account(value){account=value;gate.authChanged();},
    cloud(){head={...head,revision:15,snapshotId:'new-snapshot'};handler?.(head);},
    event(name){for(const fn of events[name]||[])fn();},
    async tick(ms){await new Promise(resolve=>setImmediate(resolve));const found=[...timers].find(([,entry])=>entry.ms===ms);assert.ok(found,'expected timer '+ms);timers.delete(found[0]);found[1].fn();await new Promise(resolve=>setImmediate(resolve));}}
}
(async()=>{
  let test=fixture();const raw=[...test.values];
  await Promise.all([test.shared(),test.shared(),test.gate.check()]);assert.equal(test.reads,1);assert.equal(test.gate.state().kind,'ready');
  await pause(1);
  test.event('pageshow');test.event('online');test.listeners.visibilitychange();await pause(30);
  assert.equal(test.reads,2);assert.equal(test.reminders,1);
  await pause(1);
  const target={isConnected:true,closest:selector=>selector.startsWith('#')?null:target,click(){},tagName:'SUMMARY'};
  for(let index=0;index<5;index++){test.listeners.click({type:'click',target,preventDefault(){},stopImmediatePropagation(){}});await pause(1);}
  assert.equal(test.reads,2,'fresh credential avoids navigation reads');
  const commit={isConnected:true,closest:selector=>selector.startsWith('#')?null:commit,click(){},tagName:'BUTTON'};
  test.listeners.click({type:'click',target:commit,preventDefault(){},stopImmediatePropagation(){}});await pause(30);
  assert.equal(test.reads,3,'unclassified potentially mutating action still checks authoritative version');
  test.expire();test.listeners.click({type:'click',target,preventDefault(){},stopImmediatePropagation(){}});await pause(30);assert.equal(test.reads,4);
  test.cloud();assert.throws(()=>test.gate.assertWrite(test.keys[0]));await pause(30);assert.equal(test.gate.state().kind,'newer');
  assert.deepEqual([...test.values],raw,'version checks never mutate learning or protection records');
  test=fixture();test.values.set(test.keys[0],'local change');test.cloud();await test.gate.check();assert.equal(test.gate.state().kind,'conflict');
  test=fixture();test.values.set('pocket-device-sync-journal-v1','{}');await test.gate.check();assert.equal(test.gate.state().kind,'protected');
  test=fixture();await test.gate.check();test.values.set('pocket-current-receive-finish-v1','{"value":{"phase":"pending"}}');assert.throws(()=>test.gate.assertWrite(test.keys[0]));
  test=fixture();test.virtual();let attempts=0;test.fetch(()=>{attempts++;throw Object.assign(Error('temporary network'),{code:'unavailable'});});
  const retry=test.shared().catch(error=>error);await test.tick(500);await test.tick(1000);assert.equal((await retry).code,'unavailable');assert.equal(attempts,3);
  test=fixture();test.virtual();attempts=0;test.fetch(()=>{if(++attempts===1)throw Object.assign(Error('temporary network'),{code:'unavailable'});return {head:{revision:14}};});
  const recovered=test.shared();await test.tick(500);assert.equal((await recovered).head.revision,14);assert.equal(attempts,2);
  test=fixture();test.virtual();let late;attempts=0;test.fetch(()=>{attempts++;return new Promise(resolve=>{late=resolve;});});
  const timeout=test.shared().catch(error=>error);await test.tick(12000);await test.tick(500);await test.tick(12000);await test.tick(1000);await test.tick(12000);
  assert.equal((await timeout).code,'CLOUD_VERSION_TIMEOUT');assert.equal(attempts,3);late({head:{revision:999}});await Promise.resolve();assert.equal(test.gate.state().kind,'unknown');
  test=fixture();let release;test.fetch(()=>new Promise(resolve=>{release=resolve;}));const stale=test.shared().catch(error=>error);await Promise.resolve();test.account('signed-out');release({head:{revision:14}});assert.match((await stale).message,/会话已变化/);
  for(const change of ['generation','mode','scope']){
    test=fixture();let resolveOld;
    const old=test.gate.readVersion({uid:'test',generation:'generation',scope:1,current:()=>true,read:()=>new Promise(resolve=>{resolveOld=resolve;})}).catch(error=>error);
    await Promise.resolve();
    if(change==='mode')test.mode('local-only');
    else await test.gate.readVersion({uid:'test',generation:change==='generation'?'new-generation':'generation',scope:change==='scope'?2:1,current:()=>true,read:async()=>({head:{revision:15}})});
    resolveOld({head:{revision:14}});assert.match((await old).message,/会话已变化/);
  }
  test=fixture();attempts=0;test.fetch(()=>{attempts++;throw Object.assign(Error('denied'),{code:'permission-denied'});});await assert.rejects(test.shared(),/denied/);assert.equal(attempts,1);
  test=fixture();test.mode('local-only');await test.gate.check();test.gate.assertWrite(test.keys[0]);assert.equal(test.reads,0);
  const results=[];
  for(const [label,code] of [...(before?[['before',before]]:[]),['after',source]]){
    test=fixture(code,20);const start=performance.now();
    if(label==='before'){await test.read();await test.gate.check();}else await Promise.all([test.shared(),test.gate.check()]);
    const startup=performance.now()-start,navStart=performance.now();
    let navigated;
    const target={isConnected:true,closest:selector=>selector.startsWith('#')?null:target,click(){navigated();},tagName:'SUMMARY'};
    for(let index=0;index<5;index++){
      await new Promise(resolve=>{navigated=resolve;test.listeners.click({type:'click',target,preventDefault(){},stopImmediatePropagation(){}});});
      await Promise.resolve();await Promise.resolve();
    }
    results.push({label,startupMs:Number(startup.toFixed(2)),fiveNavigationMs:Number((performance.now()-navStart).toFixed(2)),headReads:test.reads,generationReads:label==='before'?test.reads-1:test.reads,fullSnapshotReads:0});
  }
  console.log('ISOLATED VM, injected 20ms network latency, not Firebase/production:',JSON.stringify(results));
  if(before)assert.equal(results[0].headReads,7);assert.equal(results.at(-1).headReads,1);
  console.log('PASS shared authoritative read; merged events; 5s navigation lease; cloud invalidation/conflict/journals; bounded retry/recovery/timeout/late response; account isolation; non-transient stop; local-only; zero data writes.');
})().catch(error=>{console.error(error);process.exitCode=1;});
