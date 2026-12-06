'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/firebase-ui.js','utf8').replace(/^import .*;\r?\n/m,'');
async function scenario(local=false) {
  const nodes=new Map(), timers=new Map();let clock=0,observe,errorCallback,connects=0,mode=local?'local-only':'cloud-sync',current=null,guard=false;
  const node=id=>{if(!nodes.has(id))nodes.set(id,{id,disabled:false,hidden:false,checked:false,value:'',textContent:'',open:false,tagName:'BUTTON',addEventListener(){},replaceChildren(){},focus(){throw Error('unexpected focus');}});return nodes.get(id);};
  const accountEvents=[];
  const service={adapter:{},observe(callback,error){observe=callback;errorCallback=error;return()=>{};},async dispose(){},async logout(){throw Error('must not log out on retry');}};
  const state=()=>({user:current,status:'待备份',bound:true,localStatus:'已保存'});
  const context={console,URL,Blob,document:{getElementById:node,querySelectorAll:()=>[],addEventListener(){},body:{append(){}}},navigator:{},
    setTimeout(fn){const id=++clock;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),addEventListener(){},
    PocketEnvironment:{get mode(){return mode;},get firebaseAllowed(){return mode==='cloud-sync';},setMode(value){mode=value;},requireStorage:()=>({getItem:()=>null}),assertFirebaseAllowed(){assert.equal(mode,'cloud-sync');}},
    PocketDeviceSyncUI:{render(){},setAccountState:(...values)=>accountEvents.push(values)},
    PocketCloudBackup:{createEngine:()=>({view:state,async setUser(user){current=user;},dispose(){}})},
    PocketDeviceSync:{PRODUCTION_ENABLED:false,create:()=>({async setUser(user){if(user&&guard)throw Error('unfinished journal protected');},async dispose(){},request(){},async archive(){return 'verified';}})},
    connectFirebase:async()=>{connects++;return service;}};
  context.window=context;context.globalThis=context;vm.createContext(context);vm.runInContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  return {context,node,timers,accountEvents,get connects(){return connects;},get observe(){return observe;},get error(){return errorCallback;},guard(){guard=true;}};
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
  await test.context.PocketDeviceCloud.retryAccount();assert.equal(test.connects,2);await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');
  test=await scenario();test.error(Error('network'));assert.equal(test.accountEvents.at(-1)[0],'error');assert.equal(test.node('pocket-settings').open,false);
  test=await scenario();test.guard();await test.observe({uid:'isolated-user'});assert.equal(test.accountEvents.at(-1)[0],'signed-in');assert.equal(test.node('pocket-settings').open,false);
  test=await scenario(true);assert.equal(test.connects,0);
  console.log('PASS delayed/restored account; signed-out; timeout/retry; observer error; user-open settings preserved; journal guard unchanged; local-only zero connections.');
})().catch(error=>{console.error(error);process.exitCode=1;});
