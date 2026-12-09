'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/firebase-ui.js','utf8').replace(/^import .*;\r?\n/m,'');
async function scenario(local=false, block='', versionRead=false) {
  const nodes=new Map(), timers=new Map();let clock=0,observe,errorCallback,connects=0,mode=local?'local-only':'cloud-sync',current=null,guard=false;
  const node=id=>{if(!nodes.has(id))nodes.set(id,{id,disabled:false,hidden:false,checked:false,value:'',textContent:'',open:false,tagName:'BUTTON',addEventListener(){},replaceChildren(){},focus(){throw Error('unexpected focus');}});return nodes.get(id);};
  const accountEvents=[],dataEvents=[];let unblock,blocked=true;
  const wait=stage=>block===stage&&blocked?new Promise(resolve=>{unblock=resolve;}):Promise.resolve();
  const headStats={head:0,generation:0},keys=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
  const meta={uid:'isolated-user',generation:'test-generation',revision:14,snapshotId:'test-snapshot',base:JSON.stringify(keys.map(key=>[key,'{}']))};
  const service={adapter:{async head(){headStats.head++;return {uid:meta.uid,generation:meta.generation,revision:14,snapshotId:meta.snapshotId,dataHash:'a'.repeat(64)};},async generation(){headStats.generation++;return {uid:meta.uid,generation:meta.generation,lastRevision:14,protocolVersion:3,rulesVerified:true};}},observe(callback,error){observe=callback;errorCallback=error;return()=>{};},async dispose(){},async logout(){throw Error('must not log out on retry');}};
  const state=()=>({user:current,status:'待备份',bound:true,localStatus:'已保存'});
  const context={console,URL,Blob,performance,document:{getElementById:node,querySelectorAll:()=>[],addEventListener(){},body:{append(){}}},navigator:{},
    setTimeout(fn){const id=++clock;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),addEventListener(){},
    PocketEnvironment:{get mode(){return mode;},get firebaseAllowed(){return mode==='cloud-sync';},setMode(value){mode=value;},requireStorage:()=>({getItem:key=>versionRead?(key==='pocket-device-sync-v1'?JSON.stringify(meta):keys.includes(key)?'{}':null):null}),assertFirebaseAllowed(){assert.equal(mode,'cloud-sync');}},
    PocketDeviceSyncUI:{render(){},setAccountState:(...values)=>accountEvents.push(values),setDataState:(...values)=>dataEvents.push(values)},
    PocketCloudBackup:{createEngine:()=>({view:state,async setUser(user){await wait('binding');current=user;},dispose(){}})},
    PocketDeviceSync:{PRODUCTION_ENABLED:false,create:()=>({async setUser(user){await wait(user?'version':'prepare');if(user&&guard)throw Error('unfinished journal protected');if(user&&versionRead)await context.PocketDeviceCloud.learningHead();},async dispose(){},request(){},async archive(){return 'verified';}})},
    connectFirebase:async()=>{connects++;await wait('sdk');return service;}};
  context.window=context;context.globalThis=context;vm.createContext(context);if(versionRead)vm.runInContext(fs.readFileSync('js/cloud-session.js','utf8'),context);vm.runInContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  return {context,node,timers,accountEvents,dataEvents,headStats,get connects(){return connects;},get observe(){return observe;},get error(){return errorCallback;},guard(){guard=true;},release(){blocked=false;unblock?.();}};
}
(async()=>{
  let test=await scenario();assert.equal(test.accountEvents.at(-1)[0],'loading');assert.match(test.node('firebase-backup-status').textContent,/正在核验/);
  assert.equal(test.node('pocket-settings').open,false);test.node('pocket-settings').open=true;
  await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');assert.equal(test.node('pocket-settings').open,true);
  assert.equal(await test.context.PocketDeviceCloud.archive('load'),'verified');assert.equal(test.timers.size,0);
  await test.context.PocketDeviceCloud.setMode('local-only');
  assert.equal(test.accountEvents.at(-1)[0],'local');
  assert.equal(test.connects,1);
  await test.context.PocketDeviceCloud.setMode('cloud-sync');
  await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');
  test=await scenario();await test.observe(null);assert.equal(test.accountEvents.at(-1)[0],'signed-out');assert.equal(test.node('pocket-settings').open,false);await assert.rejects(test.context.PocketDeviceCloud.archive('load'),/尚未登录/);
  test=await scenario();for(const timer of [...test.timers.values()])timer();assert.equal(test.accountEvents.at(-1)[0],'error');assert.match(test.node('firebase-backup-status').textContent,/超时/);
  await test.context.PocketDeviceCloud.retryAccount();assert.equal(test.connects,1);await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');
  test=await scenario();test.error(Error('network'));assert.equal(test.accountEvents.at(-1)[0],'error');assert.equal(test.node('pocket-settings').open,false);
  test=await scenario();test.guard();await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');assert.equal(test.node('pocket-settings').open,false);
  test=await scenario(true);assert.equal(test.connects,0);
  for(const stage of ['prepare','binding','version']) {
    test=await scenario(false,stage);const pending=test.observe({uid:'isolated-user'});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(test.accountEvents.at(-1)[0],'signed-in');assert.equal(test.dataEvents.at(-1)[0],'loading');
    await assert.rejects(test.context.PocketDeviceCloud.archive('load'),/安全核验/);
    for(const timer of [...test.timers.values()])timer();await pending;
    assert.equal(test.dataEvents.at(-1)[0],'error');assert.match(test.dataEvents.at(-1)[2],/超时/);
    const oldObserve=test.observe;
    await Promise.all([test.context.PocketDeviceCloud.retryAccount(),test.context.PocketDeviceCloud.retryAccount()]);
    test.release();await new Promise(resolve=>setImmediate(resolve));
    await test.observe({uid:'isolated-user'});await oldObserve({uid:'stale-user'});
    assert.equal(test.dataEvents.at(-1)[0],'ready');assert.equal(await test.context.PocketDeviceCloud.archive('load'),'verified');
  }
  test=await scenario(false,'sdk');
  for(const timer of [...test.timers.values()])timer();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(test.accountEvents.at(-1)[0],'error');
  const retry=test.context.PocketDeviceCloud.retryAccount();await new Promise(resolve=>setImmediate(resolve));
  for(const timer of [...test.timers.values()])timer();await retry;
  assert.equal(test.accountEvents.at(-1)[0],'error');test.release();
  await test.context.PocketDeviceCloud.retryAccount();await test.observe({uid:'isolated-user'});
  assert.equal(test.dataEvents.at(-1)[0],'ready');
  test=await scenario();const first=test.observe({uid:'isolated-user'}),duplicate=test.observe({uid:'isolated-user'});
  await Promise.all([first,duplicate]);assert.equal(test.dataEvents.filter(value=>value[0]==='ready').length,1);
  const previousObserver=test.observe;await previousObserver({uid:'next-user'});
  assert.notEqual(test.observe,previousObserver);await test.observe({uid:'next-user'});
  await previousObserver({uid:'stale-user'});
  assert.equal(test.context.PocketDeviceCloud.identity().uid,'next-user');assert.equal(test.dataEvents.at(-1)[0],'ready');
  test=await scenario(false,'',true);await test.observe({uid:'isolated-user'});await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(test.headStats,{head:1,generation:1},'native startup bridge shares reminder read with CloudSession ready check');
  assert.equal(test.context.PocketCloudSession.state().kind,'ready');
  console.log('PASS delayed/restored account; signed-out; timeout/retry; observer error; user-open settings preserved; journal guard unchanged; local-only zero connections.');
})().catch(error=>{console.error(error);process.exitCode=1;});
