'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'js/device-status.js'),'utf8'),flush=async()=>{for(let index=0;index<200;index++)await Promise.resolve();};
const copy=value=>JSON.parse(JSON.stringify(value));let passed=0;const results=[];
function fixture(){
 const keys=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'],store=new Map(),timers=new Map(),events=new Map(),trace=[],counts={heads:0,reads:0,reports:0};let listener,failed,next=0,queryGate=null,queryRelease,headGate=null,headRelease,readFailure=false;
 const core=JSON.stringify(keys.map(key=>[key,null])),meta={uid:'synthetic',generation:'ordering_generation',revision:19,snapshotId:'nineteen',base:core};
 const head={uid:meta.uid,generation:meta.generation,revision:19,snapshotId:meta.snapshotId,dataHash:'a'.repeat(64)},peer={schemaVersion:1,deviceId:'peer',deviceType:'tablet',generation:head.generation,baseline:{generation:head.generation,revision:19,snapshotId:head.snapshotId},sequence:1,pending:'dirty',hasChanges:true,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:1000000};
 store.set('pocket-device-sync-v1',JSON.stringify(meta));store.set('pocket-device-status-control-v1:'+meta.uid,JSON.stringify({peers:[peer]}));let rows=[peer],dirty=false;
 const context={crypto:webcrypto,setTimeout,clearTimeout,addEventListener:(name,handler)=>events.set(name,handler),removeEventListener:name=>events.delete(name)};vm.runInNewContext(source,context);const api=context.PocketDeviceStatus;
 const version=()=>({uid:meta.uid,head:copy(head),generation:{uid:meta.uid,generation:head.generation,lastRevision:head.revision,protocolVersion:3,rulesVerified:true}});
 const session=api.attach({uid:meta.uid,store:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)},sha:async value=>createHash('sha256').update(value).digest('hex'),current:()=>true,deviceType:'phone',now:()=>1000000,
  setTimer:(handler,delay)=>{const id=++next;timers.set(id,{handler,delay});return id;},clearTimer:id=>timers.delete(id),
  readVersion:async()=>{counts.heads++;const result=version();if(headGate)await headGate;if(readFailure)throw Error('offline');return result;},
  localState:async()=>({meta,core,position:'null',dirty}),
  adapter:{watchDeviceStates:(_,handler,error)=>{listener=handler;failed=error;return()=>{};},readDeviceStates:async()=>{counts.reads++;const result=copy(rows);if(queryGate)await queryGate;return result;},reportDeviceStatus:async(_,id,value,guard)=>{counts.reports++;guard();return{...value,sequence:1,reportedAt:1000000};}},
  onChange:view=>{let admitted=true;try{api.assertSync('load');}catch(_){admitted=false;}trace.push({kind:view.kind,blocked:view.blocked,peerConflict:!!view.peerConflict,admitted});}});
 return{api,session,trace,counts,peer,head,version,events,core,store,initialize:()=>session.refresh({force:true}),close:()=>api.detach(),
  advance:()=>{head.revision++;head.snapshotId='snapshot-'+head.revision;},
  clean:()=>({...peer,sequence:2,pending:'clean',hasChanges:false,baseline:{generation:head.generation,revision:head.revision,snapshotId:head.snapshotId}}),
  emit:records=>{rows=records;listener(records);},holdQuery:()=>{queryGate=new Promise(resolve=>{queryRelease=resolve;});},releaseQuery:()=>{queryGate=null;queryRelease();},
  holdHead:()=>{headGate=new Promise(resolve=>{headRelease=resolve;});},releaseHead:()=>{headGate=null;headRelease();},failHead:()=>{readFailure=true;},failListener:()=>failed(Error('offline')),dirty:()=>{dirty=true;}};
}
async function check(name,work){const env=fixture();try{await work(env);passed++;results.push({name,trace:env.trace,counts:env.counts});console.log('PASS',name);}finally{env.close();}}
(async()=>{
 await check('retained dirty is locked before first asynchronous head result',async e=>{assert.equal(e.session.view().kind,'D');await flush();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));await e.initialize();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));});
 await check('head first never clears dirty before verified clean',async e=>{await e.initialize();e.advance();await e.session.refresh({version:e.version()});assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));e.emit([e.clean()]);await flush();assert.equal(e.session.view().kind,'C');});
 await check('clean first retains risk through authoritative verification',async e=>{await e.initialize();e.advance();e.holdHead();e.emit([e.clean()]);await flush();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));e.releaseHead();await flush();assert.equal(e.session.view().kind,'C');});
 await check('old dirty query completing after verified clean cannot relock',async e=>{
  await e.initialize();e.advance();await e.session.refresh({version:e.version()});e.holdQuery();const task=e.session.refresh({force:true});await flush();e.emit([e.clean()]);await flush();assert.equal(e.session.view().kind,'C');const index=e.trace.length;
  e.releaseQuery();await task;await flush();assert.ok(e.trace.slice(index).every(row=>!row.blocked&&row.admitted));assert.equal(e.session.view().kind,'C');
 });
 await check('new head during an old head request cannot release the lock',async e=>{
  await e.initialize();e.session.invalidateVersion();e.holdHead();const old=e.session.refresh({force:true});await flush();e.advance();const newer=e.session.refresh({version:e.version()});await flush();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));e.releaseHead();await Promise.all([old,newer]);assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));
 });
 await check('new clean during in-flight old query is verified before any unlock',async e=>{
  await e.initialize();e.holdQuery();const old=e.session.refresh({force:true});await flush();e.advance();e.emit([e.clean()]);await flush();const before=e.trace.length;assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));
  e.releaseQuery();await old;await flush();assert.equal(e.session.view().kind,'C');const after=e.trace.slice(before);let unlocked=false;for(const row of after){if(!row.blocked)unlocked=true;if(unlocked)assert.equal(row.admitted,true);}
 });
 await check('background/foreground recomputation cannot clear known risk',async e=>{
  await e.initialize();e.advance();for(const name of ['pageshow','focus','online'])e.events.get(name)();await flush();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));
  e.emit([e.clean()]);await flush();const start=e.trace.length;for(const name of ['pageshow','focus'])e.events.get(name)();await flush();assert.ok(e.trace.slice(start).every(row=>!row.blocked&&row.admitted));
 });
 await check('head failure before startup and listener failure retain cached dirty',async e=>{e.failHead();await e.initialize();e.failListener();assert.ok(e.trace.every(row=>row.blocked&&!row.admitted));});
 await check('a genuinely newer dirty sequence correctly relocks after clean',async e=>{
  await e.initialize();e.advance();e.emit([e.clean()]);await flush();assert.equal(e.session.view().kind,'C');e.emit([{...e.peer,sequence:3}]);assert.equal(e.session.view().kind,'D');assert.throws(()=>e.api.assertSync('load'));await flush();assert.equal(e.session.view().kind,'D');
 });
 await check('both dirty before head exists uses F without ordinary admission',async e=>{e.dirty();e.failHead();await e.initialize();assert.throws(()=>e.api.assertSync('save'));assert.throws(()=>e.api.assertSync('load'));});
 await check('real adapter ignores interleaved cache and pending-write snapshots',async e=>{
  await e.initialize();e.advance();const adapterSource=fs.readFileSync(path.join(root,'js/firebase-adapter.js'),'utf8').replace(/^import .*;\r?\n/m,'').replace('export async function connectFirebase()','async function connectFirebase()').replace(/const \[appSDK, authSDK, dbSDK\] = await Promise\.all\(\[[\s\S]*?\]\);/,'const [appSDK,authSDK,dbSDK] = injected;');
  let next;const db={getFirestore:()=>({}),doc:()=>({}),collection:()=>({}),onSnapshot:(reference,options,handler)=>{next=handler;return()=>{};}};
  const create=new Function('globalThis','injected','firebaseConfig','SDK_VERSION',adapterSource+';return connectFirebase;');
  const service=await create({PocketEnvironment:{firebaseAllowed:true,assertFirebaseAllowed(){}}},[{initializeApp:()=>({options:{projectId:'isolated'}})},{getAuth:()=>({currentUser:{uid:'synthetic'}}),setPersistence:async()=>{},browserLocalPersistence:'LOCAL'},db],{},'isolated')();
  service.adapter.watchDeviceStates('synthetic',rows=>e.emit(rows),error=>{throw error;});
  const emit=(rows,fromCache,hasPendingWrites)=>next({metadata:{fromCache,hasPendingWrites},docs:rows.map(row=>({data:()=>row}))});
  emit([e.clean()],true,false);emit([e.clean()],false,true);await flush();assert.equal(e.session.view().kind,'D');
  emit([e.peer],false,false);emit([e.clean()],false,false);await flush();assert.equal(e.session.view().kind,'C');const index=e.trace.length;
  emit([{...e.peer,sequence:3}],true,false);emit([e.peer],false,false);await flush();assert.ok(e.trace.slice(index).every(row=>!row.blocked&&row.admitted));
 });
 const output=path.join(root,'artifacts/task06-status-ordering');fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'ordering-unit-results.json'),JSON.stringify({passed,results,environment:'synthetic VM; all callbacks sampled; zero Firebase'},null,2));console.log(JSON.stringify({passed}));
})().catch(error=>{console.error(error);process.exitCode=1;});
