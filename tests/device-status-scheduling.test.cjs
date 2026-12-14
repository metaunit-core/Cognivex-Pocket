'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{webcrypto,createHash}=require('node:crypto'),{performance}=require('node:perf_hooks');
const source=fs.readFileSync(path.join(__dirname,'../js/device-status.js'),'utf8');
const keys=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
const sha=value=>createHash('sha256').update(value).digest('hex');
const flush=async()=>{for(let index=0;index<150;index++)await Promise.resolve();};
const metrics=[];let passed=0;
function fixture({type='phone',peerDirty=true,revision=5}={}){
 let clock=1000000,nextTimer=0,listener,failed,current=true,reportError=null,readError=null,gate=null,releaseGate,reportedHook=null,versionResult=null;
 const timers=new Map(),events=new Map(),store=new Map([[keys[0],'{"materials":[]}']]),counts={versions:0,reads:0,reports:0},history=[],views=[];
 const core=()=>JSON.stringify(keys.map(key=>[key,store.get(key)??null]));
 let meta={uid:'synthetic-account',generation:'synthetic_generation',revision,snapshotId:'snapshot-'+revision,base:core()};
 store.set('pocket-device-sync-v1',JSON.stringify(meta));
 const head={...meta,dataHash:'a'.repeat(64)};delete head.base;
 const peer={schemaVersion:1,deviceId:'synthetic-peer',deviceType:type==='phone'?'tablet':'phone',sequence:1,generation:meta.generation,baseline:{generation:head.generation,revision,snapshotId:head.snapshotId},pending:peerDirty?'dirty':'clean',hasChanges:peerDirty,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:clock};
 let remotePeer={...peer},own=null;
 const context={crypto:webcrypto,setTimeout,clearTimeout,addEventListener:(name,handler)=>events.set(name,handler),removeEventListener:(name,handler)=>{if(events.get(name)===handler)events.delete(name);}};
 vm.runInNewContext(source,context);
 const adapter={
  watchDeviceStates:(_,handler,error)=>{listener=handler;failed=error;return()=>{listener=null;};},
  readDeviceStates:async()=>{counts.reads++;if(gate)await gate;if(readError)throw readError;return[...(own?[own]:[]),remotePeer];},
  reportDeviceStatus:async(_,id,value,guard)=>{counts.reports++;guard();if(reportError)throw reportError;own={...value,sequence:(own?.sequence||0)+1,reportedAt:clock};history.push({...own});if(reportedHook)reportedHook({...own});guard();return own;}
 };
 const options={uid:meta.uid,deviceType:type,adapter,store:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)},sha:async value=>sha(value),
  localState:async()=>{const value=JSON.parse(store.get('pocket-device-sync-v1'));return{meta:value,core:core(),position:'null',dirty:core()!==value.base,protected:!!value.conflict};},
  readVersion:async()=>{counts.versions++;if(readError)throw readError;return versionResult || {head:{...head}};},current:()=>current,now:()=>clock,
  setTimer:(handler,delay)=>{const id=++nextTimer;timers.set(id,{handler,at:clock+delay,delay});return id;},clearTimer:id=>timers.delete(id),onChange:value=>views.push({...value})};
 const session=context.PocketDeviceStatus.attach(options);
 const api=context.PocketDeviceStatus;
 const saveLocal=()=>{meta={...JSON.parse(store.get('pocket-device-sync-v1')),generation:head.generation,revision:head.revision,snapshotId:head.snapshotId,base:core()};store.set('pocket-device-sync-v1',JSON.stringify(meta));};
 return{api,session,head,peer,counts,history,views,timers,store,core,events,
  initialize:()=>session.refresh({report:true}),close:()=>api.detach(),restart:()=>api.attach(options),saveLocal,
  modify:()=>{store.set(keys[0],JSON.stringify({materials:[],change:clock++}));session.schedule(true);},
  clean:()=>({...peer,sequence:peer.sequence+1,pending:'clean',hasChanges:false,reportedAt:clock,baseline:{generation:head.generation,revision:head.revision,snapshotId:head.snapshotId}}),
  remote:value=>{remotePeer=value;},emit:value=>{remotePeer=value;listener([value]);},
  fail:error=>{reportError=error;},readFail:error=>{readError=error;},hook:handler=>{reportedHook=handler;},
  hold:()=>{gate=new Promise(resolve=>{releaseGate=resolve;});},release:()=>{gate=null;releaseGate();},
  tick:async delay=>{clock+=delay;const due=[...timers].filter(([,timer])=>timer.at<=clock);for(const[id,timer]of due){if(timers.delete(id))timer.handler();}await flush();},
  versionResult:value=>{versionResult=value;},now:()=>clock,active:value=>{current=value;},listenerFail:()=>failed(Error('offline'))};
}
async function check(name,work,options){const env=fixture(options);try{await env.initialize();await work(env);passed++;console.log('PASS',name);}finally{env.close();}}
(async()=>{
 await check('post-save report survives an overlapping read-only task',async e=>{
  e.modify();await e.session.refresh({report:true});e.hold();const reading=e.session.refresh({force:true});await flush();
  e.head.revision++;e.head.snapshotId='saved';e.saveLocal();const before=e.counts.reports;
  const report=e.session.refresh({report:true});e.release();await Promise.all([reading,report]);
  assert.equal(e.counts.reports,before+1);assert.equal(e.history.at(-1).pending,'clean');assert.equal(e.history.at(-1).baseline.revision,e.head.revision);
 });
 await check('clean received during in-flight verification automatically unlocks',async e=>{
  const start=performance.now(),before={...e.counts};e.hold();const pending=e.session.refresh({force:true});await flush();e.head.revision++;e.head.snapshotId='next';
  e.emit(e.clean());await flush();assert.equal(e.session.view().blocked,true);e.release();await pending;await flush();
  assert.equal(e.session.view().kind,'C');assert.equal(e.session.view().blocked,false);assert.ok(e.views.some(view=>view.reason==='正在核验平板最新同步状态'));
  metrics.push({scenario:'overlapping-clean-compensation',syntheticWallMs:performance.now()-start,versionReads:e.counts.versions-before.versions,statusReads:e.counts.reads-before.reads,statusWrites:e.counts.reports-before.reports});
 });
 await check('fresh five-second head is invalidated for new clean evidence',async e=>{
  const before=e.counts.versions;e.head.revision++;e.head.snapshotId='new';e.emit(e.clean());await flush();
  assert.equal(e.session.view().kind,'C');assert.equal(e.counts.versions,before+1);
 });
 await check('ordinary force still reuses the valid five-second authority',async e=>{const before=e.counts.versions;await e.session.refresh({force:true});assert.equal(e.counts.versions,before);});
 await check('ordinary matching version checks retain the five-second read lease',async e=>{
  const before=JSON.stringify(e.counts);for(let index=0;index<10;index++)await e.session.refresh({version:{head:{...e.head}}});assert.equal(JSON.stringify(e.counts),before);
  e.head.revision++;e.head.snapshotId='new';const reads=e.counts.reads;await e.session.refresh({version:{head:{...e.head}}});assert.equal(e.counts.reads,reads+1);
 });
 await check('collect compensation is bounded for inconsistent clean evidence',async e=>{
  const clean=e.clean();clean.baseline.revision+=10;e.remote(clean);const before=e.counts.versions;
  await e.session.refresh({force:true});assert.equal(e.session.view().kind,'D');assert.equal(e.counts.versions,before+1);
  for(let index=0;index<15;index++)e.emit(clean);await flush();assert.equal(e.counts.versions,before+1);
  const reads=e.counts.reads;await e.tick(300000);assert.equal(e.counts.reads,reads);
 });
 await check('latest real changes remain dirty after a save',async e=>{
  e.modify();await e.session.refresh({report:true});e.saveLocal();e.modify();await e.session.refresh({report:true});
  assert.equal(e.history.at(-1).pending,'dirty');assert.equal(e.history.at(-1).hasChanges,true);
 });
 await check('change during report is re-read and never accepted as clean completion',async e=>{
  e.saveLocal();let once=true;e.hook(()=>{if(once){once=false;e.modify();}});
  e.head.revision++;e.head.snapshotId='saved';e.saveLocal();await e.session.refresh({report:true});await e.tick(350);
  assert.equal(e.history.at(-1).pending,'dirty');assert.equal(e.session.diagnostics().pending.report,false);
 });
 await check('save success and report failure are independent with two retries maximum',async e=>{
  e.fail(Object.assign(Error('offline'),{code:'unavailable'}));e.modify();e.saveLocal();const before=e.counts.reports;
  const result=await e.api.manual(async()=>({saved:true}),{action:'save'});assert.equal(result.saved,true);
  await e.tick(350);assert.equal(e.session.view().reportHint,'学习进度已保存，设备状态待更新');
  await e.tick(500);await e.tick(1000);assert.equal(e.counts.reports,before+3);
  assert.equal(e.session.diagnostics().pending.report,true);const requests=JSON.stringify(e.counts);await e.tick(600000);assert.equal(JSON.stringify(e.counts),requests);
  metrics.push({scenario:'network-failure',automaticRetries:2,totalReportAttempts:e.counts.reports-before,idleExtraRequests:0});
 },{peerDirty:false});
 await check('online event retries pending status only, not full archives',async e=>{
  e.fail(Object.assign(Error('offline'),{code:'unavailable'}));e.head.revision++;e.saveLocal();await e.session.refresh({report:true});
  e.fail(null);e.events.get('online')();await e.tick(350);assert.equal(e.history.at(-1).pending,'clean');assert.equal(e.session.diagnostics().pending.report,false);
 },{peerDirty:false});
 await check('refresh reconstructs a failed clean report without changing learning data',async e=>{
  e.head.revision++;e.saveLocal();e.fail(Object.assign(Error('offline'),{code:'unavailable'}));await e.session.refresh({report:true});
  const before=e.core();e.fail(null);const restarted=e.restart();await restarted.refresh({report:true});
  assert.equal(e.history.at(-1).pending,'clean');assert.equal(e.history.at(-1).baseline.revision,e.head.revision);assert.equal(e.core(),before);
 },{peerDirty:false});
 await check('late timed-out device read cannot overwrite newer verification state',async e=>{
  e.hold();const pending=e.session.refresh({force:true});await flush();await e.tick(12000);await pending;
  assert.equal(e.session.diagnostics().serverConfirmed,false);e.release();await flush();assert.equal(e.session.diagnostics().serverConfirmed,false);
  await e.tick(500);assert.equal(e.session.diagnostics().serverConfirmed,true);assert.equal(e.session.view().kind,'D');
 });
 await check('many concurrent requests coalesce without duplicate status writes',async e=>{
  e.hold();const reading=e.session.refresh({force:true});await flush();e.head.revision++;e.saveLocal();const before={...e.counts};
  const requests=Array.from({length:20},()=>e.session.refresh({report:true,force:true}));e.release();await Promise.all([reading,...requests]);
  assert.equal(e.counts.reports-before.reports,1);assert.equal(e.counts.reads-before.reads,1);
 });
 await check('old dirty arriving after newer verified clean cannot relock',async e=>{e.emit(e.clean());await flush();e.emit(e.peer);await flush();assert.equal(e.session.view().blocked,false);});
 await check('account switch invalidates work and retry callbacks',async e=>{
  e.hold();const pending=e.session.refresh({force:true});await flush();e.active(false);e.release();await pending;const before=JSON.stringify(e.counts);
  await e.tick(600000);assert.equal(JSON.stringify(e.counts),before);
 });
 await check('generation changes during report cannot publish stale success',async e=>{
  e.head.revision++;e.saveLocal();e.hook(()=>{const meta=JSON.parse(e.store.get('pocket-device-sync-v1'));meta.generation='different_generation';e.store.set('pocket-device-sync-v1',JSON.stringify(meta));});
  await e.session.refresh({report:true});assert.equal(e.session.diagnostics().pending.report,true);assert.notEqual(e.session.view().kind,'A');
 });
 await check('detach removes online/foreground handlers and pending timers',async e=>{e.close();assert.equal(e.events.size,0);assert.equal(e.timers.size,0);});
 await check('generation metadata mismatch cannot clear an existing dirty lock',async e=>{
  e.head.revision++;e.head.snapshotId='new';e.versionResult({uid:e.head.uid,head:{...e.head},generation:{uid:e.head.uid,generation:e.head.generation,lastRevision:999,protocolVersion:3,rulesVerified:true}});
  e.emit(e.clean());await flush();assert.equal(e.session.view().blocked,true);assert.throws(()=>e.api.assertSync('load'));
 });
 await check('foreground resumes pending report after a non-network failure',async e=>{
  e.fail(Error('status temporarily unavailable'));e.head.revision++;e.saveLocal();await e.session.refresh({report:true});e.fail(null);
  e.events.get('focus')();await e.tick(350);assert.equal(e.session.diagnostics().pending.report,false);
 });
 await check('known dirty expiry or listener failure does not unlock',async e=>{await e.tick(120001);e.listenerFail();assert.equal(e.session.view().blocked,true);assert.throws(()=>e.api.assertSync('load'));});
 await check('both dirty still uses existing E/F controlled recovery',async e=>{e.modify();await e.session.refresh({report:true});assert.equal(e.session.view().peerConflict,true);assert.throws(()=>e.api.assertSync('save'));e.head.revision++;e.session.invalidateVersion();await e.session.refresh({force:true});assert.equal(e.session.view().kind,'E');});
 for(const type of ['phone','tablet'])await check(type+' automatically unlocks on verified clean',async e=>{
  const start=performance.now(),before={...e.counts};e.head.revision++;e.head.snapshotId='next';e.emit(e.clean());await flush();assert.equal(e.session.view().kind,'C');
  metrics.push({scenario:type+'-unlock',elapsedMs:performance.now()-start,versionReads:e.counts.versions-before.versions,statusReads:e.counts.reads-before.reads,statusWrites:e.counts.reports-before.reports});
 },{type});
 await check('revision19 baseline and old dirty do not imply revision20 upload success',async e=>{
  e.head.revision=20;e.head.snapshotId='snapshot-20';e.session.invalidateVersion();await e.session.refresh({force:true});assert.equal(e.session.view().kind,'D');
  e.emit(e.clean());await flush();assert.equal(e.session.view().kind,'C');
 },{revision:19});
 await check('startup recomputes clean from verified local baseline',async e=>{
  e.head.revision++;e.saveLocal();await e.session.refresh({report:true});assert.equal(e.history.at(-1).pending,'clean');assert.equal(e.history.at(-1).baseline.revision,e.head.revision);
 },{revision:19,peerDirty:false});
 await check('post-save report latency includes only existing debounce',async e=>{
  e.modify();await e.session.refresh({report:true});e.saveLocal();const start=e.now(),real=performance.now(),before={...e.counts};
  await e.api.manual(async()=>true,{action:'save'});await e.tick(349);assert.equal(e.counts.reports,before.reports);await e.tick(1);
  assert.equal(e.history.at(-1).pending,'clean');assert.equal(e.session.view().reportHint,undefined);
  metrics.push({scenario:'post-save',fakeClockDelayMs:e.now()-start,cpuWallMs:performance.now()-real,versionReads:e.counts.versions-before.versions,statusReads:e.counts.reads-before.reads,statusWrites:e.counts.reports-before.reports});
 },{peerDirty:false});
 for(const type of ['phone','tablet'])await check(type+' save to peer unlock uses actual paired state engines',async sender=>{
  const receiver=fixture({type:type==='phone'?'tablet':'phone'});
  try{
   await receiver.initialize();sender.modify();await sender.session.refresh({report:true});
   const beforeSender={...sender.counts},beforeReceiver={...receiver.counts};let deliveredAt=null;
   sender.hook(record=>{if(record.pending==='clean'){deliveredAt=performance.now();receiver.emit({...record,deviceId:receiver.peer.deviceId});}});
   const savedAt=performance.now();await sender.api.manual(async()=>{
    sender.head.revision++;sender.head.snapshotId='paired-save';sender.saveLocal();receiver.head.revision=sender.head.revision;receiver.head.snapshotId=sender.head.snapshotId;return true;
   },{action:'save'});
   await receiver.tick(351);await sender.tick(350);await flush();assert.equal(receiver.session.view().kind,'C');assert.ok(deliveredAt!==null);
   metrics.push({scenario:type+'-paired-save',fakeDebounceMs:350,syntheticSaveToReportWallMs:deliveredAt-savedAt,syntheticReportToUnlockWallMs:performance.now()-deliveredAt,
    senderVersionReads:sender.counts.versions-beforeSender.versions,senderStatusReads:sender.counts.reads-beforeSender.reads,senderStatusWrites:sender.counts.reports-beforeSender.reports,
    receiverVersionReads:receiver.counts.versions-beforeReceiver.versions,receiverStatusReads:receiver.counts.reads-beforeReceiver.reads,receiverStatusWrites:receiver.counts.reports-beforeReceiver.reports});
  }finally{receiver.close();}
 },{type,peerDirty:false});
 const output=path.join(__dirname,'../artifacts/task06-status-scheduling');fs.mkdirSync(output,{recursive:true});
 fs.writeFileSync(path.join(output,'scheduling-results.json'),JSON.stringify({passed,metrics,environment:'synthetic VM, fake clock; not production network',productionRequests:0},null,2));
 console.log(JSON.stringify({passed,metrics}));
})().catch(error=>{console.error(error);process.exitCode=1;});
