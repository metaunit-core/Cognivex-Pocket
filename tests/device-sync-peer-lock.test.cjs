'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../js/device-status.js'),'utf8');
const keys=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
const digest=value=>createHash('sha256').update(value).digest('hex');
const flush=async()=>{for(let index=0;index<40;index++)await Promise.resolve();};
let passed=0;
async function scenario(name,work,{knownDirty=true}={}){
 const context={crypto:webcrypto,setTimeout,clearTimeout};vm.runInNewContext(source,context);
 const api=context.PocketDeviceStatus,records=new Map([[keys[0],'{"materials":[]}']]),timers=new Map();let timerId=0,clock=1000000,listener,failed,offline=false;
 const core=()=>JSON.stringify(keys.map(key=>[key,records.get(key)??null]));
 const meta={uid:'A',generation:'generation_token_test',revision:5,snapshotId:'five',base:core()},head={...meta,dataHash:'a'.repeat(64)};
 records.set('pocket-device-sync-v1',JSON.stringify(meta));
 const peer={schemaVersion:1,sequence:1,deviceId:'peer',deviceType:'tablet',generation:meta.generation,baseline:{...head},pending:knownDirty?'dirty':'unknown',hasChanges:knownDirty,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:clock};
 let remote=[peer],reads=0,reports=0;
 const options={adapter:{watchDeviceStates:(_,next,error)=>{listener=next;failed=error;return()=>{};},readDeviceStates:async()=>{reads++;if(offline)throw Error('offline');return remote;},reportDeviceStatus:async(_,id,value,guard)=>{reports++;guard();return{...value,sequence:1,reportedAt:clock};}},store:{getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)},uid:'A',deviceType:'phone',sha:async value=>digest(value),current:()=>true,now:()=>clock,setTimer:(handler,delay)=>{const id=++timerId;timers.set(id,{handler,delay});return id;},clearTimer:id=>timers.delete(id),readVersion:async()=>{if(offline)throw Error('offline');return{head:{...head}};},localState:async()=>({meta:JSON.parse(records.get('pocket-device-sync-v1')),core:core(),position:'null',dirty:core()!==JSON.parse(records.get('pocket-device-sync-v1')).base})};
 const session=api.attach(options);
 await session.refresh({force:true});
 const env={api,session,peer,meta,head,records,core,restart:()=>{api.detach();return api.attach(options);},emit:value=>listener(value),fail:()=>failed(Error('listener offline')),remote:value=>{remote=value;},offline:value=>{offline=value;},advance:value=>{clock+=value;},counts:()=>({reads,reports}),dirty:()=>records.set(keys[0],'{"materials":[],"changed":true}'),clean:()=>({...peer,sequence:peer.sequence+1,pending:'clean',hasChanges:false,reportedAt:clock})};
 try{await work(env);passed++;console.log('PASS',name);}finally{api.detach();}
}
(async()=>{
 await scenario('known peer dirty rejects save and load',async e=>{for(const action of ['save','load'])assert.throws(()=>e.api.assertSync(action),error=>error.code==='PEER_DIRTY_LOCKED');});
 await scenario('symmetric phone/tablet classification',async e=>{const result=e.api.classify({meta:e.meta,head:e.head,dirty:false,peers:[{...e.peer,deviceType:'phone'}]});assert.equal(result.kind,'D');assert.equal(result.blocked,true);});
 await scenario('expired dirty and listener failure retain lock',async e=>{e.advance(240001);e.fail();assert.throws(()=>e.api.assertSync('load'));});
 await scenario('absent peer after refresh cannot erase known dirty',async e=>{e.remote([]);await e.session.refresh({force:true});assert.throws(()=>e.api.assertSync('save'));});
 await scenario('clean with wrong baseline cannot unlock',async e=>{e.remote([{...e.clean(),baseline:{...e.meta,revision:6}}]);await e.session.refresh({force:true});assert.equal(e.session.view().kind,'D');});
 await scenario('stale clean cannot unlock',async e=>{e.remote([{...e.clean(),reportedAt:1}]);await e.session.refresh({force:true});assert.equal(e.session.view().kind,'D');});
 await scenario('new verified clean unlocks both operations',async e=>{e.remote([e.clean()]);await e.session.refresh({force:true});assert.doesNotThrow(()=>e.api.assertSync('save'));assert.doesNotThrow(()=>e.api.assertSync('load'));});
 await scenario('new head and matching clean produce C',async e=>{e.head.revision=6;e.head.snapshotId='six';const clean=e.clean();clean.baseline={...e.head};e.remote([clean]);e.session.invalidateVersion();await e.session.refresh({force:true});assert.equal(e.session.view().kind,'C');assert.doesNotThrow(()=>e.api.assertSync('load'));});
 await scenario('failed authority read cannot clear dirty',async e=>{e.remote([e.clean()]);e.offline(true);e.session.invalidateVersion();await e.session.refresh({force:true});assert.throws(()=>e.api.assertSync('load'));});
 await scenario('unknown peer never creates new lock',async e=>{assert.equal(e.session.view().blocked,false);assert.doesNotThrow(()=>e.api.assertSync('save'));},{knownDirty:false});
 await scenario('both dirty uses F and preserves controlled recovery',async e=>{e.dirty();await e.session.refresh({force:true});assert.equal(e.session.view().kind,'F');assert.equal(e.session.view().peerConflict,true);assert.throws(()=>e.api.assertSync('save'));assert.throws(()=>e.api.assertSync('load'));await e.api.manual(async()=>{e.api.assertSync();e.records.set(keys[0],'{"materials":[]}');e.api.assertSync();},{action:'load',controlled:true});});
 await scenario('peer changes during async operation stop before dangerous continuation',async e=>{e.peer.pending='unknown';e.peer.hasChanges=false;await e.session.refresh({force:true});await assert.rejects(e.api.manual(async()=>{e.peer.pending='dirty';e.peer.hasChanges=true;e.peer.sequence++;e.emit([e.peer]);await flush();e.api.assertSync();},{action:'load'}),error=>error.code==='PEER_DIRTY_LOCKED');});
 await scenario('manual operation suppresses reports but not peer listeners',async e=>{e.dirty();await e.session.refresh({force:true});const before=e.counts().reports;await assert.rejects(e.api.manual(async()=>{await e.session.refresh({report:true});e.peer.sequence++;e.emit([e.peer]);await flush();e.api.assertSync();},{action:'load',controlled:true}),error=>error.code==='PEER_DIRTY_LOCKED');assert.equal(e.counts().reports,before);});
 await scenario('restart restores persisted risk even before head finishes loading',async e=>{e.offline(true);const restarted=e.restart();assert.throws(()=>restarted.assertSync('load'));await restarted.refresh({force:true});assert.throws(()=>restarted.assertSync('save'));});
 console.log(JSON.stringify({passed,scope:'isolated synthetic state and operation guard tests; no Firebase'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
