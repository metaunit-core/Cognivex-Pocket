'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {boot,seed}=require('./helpers/pocket-learning-ui.cjs');
(async()=>{
 const initial=seed(3),app=boot({store:new Map([['cognivex-pocket-state',JSON.stringify(initial)]])});await app.ready;
 const c=app.context;vm.runInContext(fs.readFileSync('js/relearning.js','utf8'),c);
 const store=c.PocketEnvironment.requireStorage(),state=c.PocketStorage.loadState();
 c.PocketRelearning.start(state,['m1','m2','m3']);c.PocketStorage.saveState(state);
 c.PocketDeviceSync={META:'mock-meta',KEYS:['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1']};
 c.PocketDeviceCloud={identity:()=>({uid:'mock-user'})};store.setItem('mock-meta',JSON.stringify({uid:'mock-user',conflict:false}));
 const m=c.PocketLearningContinuation,scene=m.localScene({page:'relearning'},state),canonical=JSON.parse(JSON.stringify(scene));delete canonical.anchor.current;
 const text=()=>JSON.stringify(c.PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
 const record={version:1,id:'legacy-position',uid:'mock-user',coreHash:await c.PocketCloudBackup.sha(text()),position:canonical};
 const before=JSON.stringify([...app.store]);
 assert.ok(await m.validateLocalRecord(record,state));
 assert.ok(await m.validateLocalRecord({...record,position:scene},state));
 const control={...record};delete control.version;assert.ok(await m.validateLocalRecord(control,state,false));
 for(const mutate of [r=>r.uid='foreign',r=>r.coreHash='bad',r=>delete r.coreHash,r=>r.position.anchor.id='foreign',
  r=>r.position.anchor.checkpoint.taskId='foreign',r=>r.position.anchor.checkpoint.materialId='foreign',
  r=>r.position.anchor.checkpoint.currentGroupIndex=99,r=>r.position.anchor.checkpoint.currentRunIndex=99,
  r=>r.position.anchor.checkpoint.currentStep='groupComplete',r=>r.position.view.outputPage='invalid',
  r=>r.position.anchor.current={groupId:'forged'},r=>r.position.anchor.extra=true]){
  const bad=JSON.parse(JSON.stringify(record));mutate(bad);assert.equal(await m.validateLocalRecord(bad,state),null);
 }
 assert.equal(JSON.stringify([...app.store]),before,'validation must never rewrite data or records');
 const sha=c.PocketCloudBackup.sha;c.PocketCloudBackup.sha=async raw=>{store.setItem('pocket-training-sop-model-v1','changed-during-hash');return sha(raw);};
 assert.equal(await m.validateLocalRecord(record,state),null,'snapshot change during hash must reject');
 console.log('PASS canonical/legacy/current/control validation, 12 invalid identities/evidence/hashes, no writes and in-flight snapshot race');
})().catch(e=>{console.error(e);process.exitCode=1;});
