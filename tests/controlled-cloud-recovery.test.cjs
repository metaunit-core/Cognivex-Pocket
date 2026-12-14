'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const original = fs.readFileSync(path.join(__dirname,'device-sync.test.cjs'),'utf8');
const prefix = original.slice(0,original.indexOf('(async () => {')).replace('activationAllowed: true,','activationAllowed: true, manualOnly: true,');
const {device,cloud} = new Function('require','__dirname',prefix+'\nreturn {device,cloud};')(require,__dirname);
const main = 'cognivex-pocket-state', metaKey = 'pocket-device-sync-v1', journalKey = 'pocket-device-sync-journal-v1';
const receiptKey = 'pocket-controlled-cloud-recovery-v1';
const sha = value => createHash('sha256').update(value).digest('hex');
const results = [];
let target, authority;
async function scenario(name,work) {
  target = device(); target.options.memory = target.memory;
  await target.login();
  if (!cloud.heads.has('A')) await target.transport.bindLocal(await target.transport.compare());
  await target.initialize();
  authority = target.store.get(main);
  target.store.set(main,JSON.stringify({...JSON.parse(authority),localOnly:'preserved independent progress'}));
  const meta = JSON.parse(target.store.get(metaKey)); meta.conflict = true;
  target.store.set(metaKey,JSON.stringify(meta));
  const initialCloud = JSON.stringify([...cloud.heads,...cloud.manifests,...cloud.chunks]);
  try { await work(); assert.equal(JSON.stringify([...cloud.heads,...cloud.manifests,...cloud.chunks]),initialCloud,'no cloud mutations'); results.push({name,passed:true}); }
  finally { await target.stop(); }
}
const prepare = () => target.sync.acceptedCloudRecovery();
const execute = plan => target.sync.acceptedCloudRecovery(plan);
const state = () => JSON.stringify([...target.store]);
async function fault(phase,change) {
  const plan = await prepare(), storage = target.context.localStorage, write = storage.setItem;
  storage.setItem = (key,value) => {
    if (key === receiptKey && JSON.parse(value).value.phase === phase) { if (change) change(); throw Error('injected '+phase); }
    write(key,value);
  };
  await assert.rejects(execute(plan),/injected|未完成/);
  assert.ok(target.store.get(journalKey) || target.store.get(receiptKey));
  assert.throws(()=>target.context.PocketDeviceSync.recoveryReady());
  storage.setItem = write;
}
(async()=>{
  await scenario('dynamic revision, exact restore and independently recoverable archive',async()=>{
    const before = target.store.get(main), plan = await prepare();
    assert.notEqual(plan.revision,14);
    const result = await execute(plan); assert.equal(result.recovered,true);
    assert.equal(target.store.get(main),authority); assert.equal(JSON.stringify(target.memory()),authority);
    const bound = JSON.parse(target.store.get(metaKey)); assert.equal(bound.conflict,false);
    assert.equal(bound.base,JSON.stringify(target.context.PocketDeviceSync.KEYS.map(key=>[key,target.store.get(key)??null])));
    const backup = await target.options.vault.read(bound.rescueKey);
    assert.equal(backup.local.rawState,before);
    const restored = device();
    try {
      assert.equal((await restored.context.PocketLearningBackup.verify(JSON.stringify(backup.local))).valid,true);
      backup.local.entries.forEach(entry=>entry.content===null?restored.store.delete(entry.key):restored.store.set(entry.key,entry.content));
      restored.options.applyMemory(JSON.parse(restored.store.get(main)));
      assert.equal(sha(JSON.stringify(restored.memory())),sha(before));
    } finally { await restored.stop(); }
    assert.equal(JSON.parse(target.store.get(receiptKey)).value.phase,'complete');
    assert.equal(target.store.has(journalKey),false);
    await target.sync.archive('load');
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/device-sync.js'),'utf8'),target.context);
    assert.doesNotThrow(()=>target.context.PocketDeviceSync.recoveryReady());
  });
  await scenario('cancelled preview changes no local records',async()=>{const before=state();await prepare();assert.equal(state(),before);});
  await scenario('cancel explicitly revokes confirmation plan',async()=>{const before=state(),plan=await prepare();await execute({...plan,cancel:true});assert.equal(state(),before);await assert.rejects(execute(plan),/计划已失效/);});
  await scenario('ordinary load still rejects conflict without modifying records',async()=>{const before=state();await assert.rejects(target.sync.archive('load'));assert.equal(state(),before);});
  await scenario('independent local changes without conflict can be explicitly restored',async()=>{const meta=JSON.parse(target.store.get(metaKey));meta.conflict=false;target.store.set(metaKey,JSON.stringify(meta));await execute(await prepare());assert.equal(target.store.get(main),authority);});
  await scenario('confirmed local mutation invalidates plan',async()=>{const plan=await prepare();target.store.set(main,JSON.stringify({...JSON.parse(target.store.get(main)),newer:true}));const before=target.store.get(main);await assert.rejects(execute(plan),/计划已失效/);assert.equal(target.store.get(main),before);});
  await scenario('confirmed protection mutation invalidates plan',async()=>{const plan=await prepare();target.store.set('pocket-sync-deletion-v1','changed');await assert.rejects(execute(plan),/计划已失效/);});
  await scenario('cloud snapshot identity change stops recovery',async()=>{const plan=await prepare(),head=cloud.heads.get('A'),saved=head.snapshotId;head.snapshotId='missing';try{await assert.rejects(execute(plan));}finally{head.snapshotId=saved;}});
  await scenario('generation change stops recovery',async()=>{const plan=await prepare(),head=cloud.heads.get('A'),saved=head.generation;head.generation='changed';try{await assert.rejects(execute(plan));}finally{head.generation=saved;}});
  await scenario('account change invalidates plan',async()=>{const plan=await prepare();await target.sync.setUser(null);await assert.rejects(execute(plan));});
  await scenario('safety archive creation failure leaves data untouched',async()=>{const plan=await prepare(),before=state();target.options.vault.fail(true);await assert.rejects(execute(plan));target.options.vault.fail(false);assert.equal(state(),before);});
  await scenario('prepared receipt write failure never starts core writes',async()=>{const plan=await prepare(),before=target.store.get(main),meta=target.store.get(metaKey);target.fail(receiptKey);await assert.rejects(execute(plan));assert.equal(target.store.get(main),before);assert.equal(target.store.get(metaKey),meta);assert.equal(target.store.has(journalKey),false);});
  await scenario('archive readback corruption stops before writes',async()=>{const plan=await prepare(),before=state(),read=target.options.vault.read;target.options.vault.read=async ref=>{const value=await read(ref);value.local.rawState='corrupt';return value;};await assert.rejects(execute(plan),/归档/);assert.equal(state(),before);});
  await scenario('memory update failure retains transaction and archive',async()=>{target.memoryFail();await assert.rejects(execute(await prepare()),/render failed/);assert.ok(target.store.get(journalKey));});
  for (const phase of ['applying','core-written','memory-applied','position-applied','verified','complete']) await scenario('phase fault: '+phase,()=>fault(phase));
  await scenario('partial core write is never rolled back blindly',async()=>{
    const plan=await prepare(),storage=target.context.localStorage,write=storage.setItem;
    storage.setItem=(key,value)=>{if(key==='pocket-training-sop-model-v1')throw Error('partial core write');write(key,value);};
    await assert.rejects(execute(plan));storage.setItem=write;
    assert.ok(target.store.get(journalKey));assert.equal(target.store.get(main),authority);
  });
  await scenario('baseline write failure retains protection',async()=>{const plan=await prepare();target.fail(metaKey);await assert.rejects(execute(plan));assert.ok(target.store.get(journalKey));});
  await scenario('known old v2 transaction safely archived and handed off',async()=>{
    const local=await target.context.PocketLearningBackup.create(),remote=(await target.transport.inspectSync()).snapshot.backup;
    const reference=await target.options.vault.save({version:1,local,remote,meta:target.store.get(metaKey)});
    const old=JSON.stringify({version:2,uid:'A',rescue:reference});target.store.set(journalKey,old);
    await execute(await prepare());
    const copy=await target.options.vault.read(JSON.parse(target.store.get(metaKey)).rescueKey);
    assert.equal(copy.recovery.records.find(([key])=>key===journalKey)[1],old);
    assert.ok(target.options.vault.records.has(reference.id));
  });
  await scenario('unknown old partial transaction stops',async()=>{
    const local=await target.context.PocketLearningBackup.create(),remote=(await target.transport.inspectSync()).snapshot.backup;
    const reference=await target.options.vault.save({local,remote,meta:target.store.get(metaKey)});
    target.store.set(journalKey,JSON.stringify({version:2,uid:'A',rescue:reference}));
    target.store.set(main,JSON.stringify({...JSON.parse(local.rawState),unexpected:true}));await assert.rejects(prepare(),/未知/);
  });
  await scenario('malformed old journal stops without clearing',async()=>{target.store.set(journalKey,'bad json');await assert.rejects(prepare());assert.equal(target.store.get(journalKey),'bad json');});
  await scenario('missing old indexed copy stops',async()=>{target.store.set(journalKey,JSON.stringify({version:2,uid:'A',rescue:{id:'missing',checksum:'a'.repeat(64)}}));await assert.rejects(prepare());});
  await scenario('other repair journal cannot be bypassed',async()=>{target.store.set('pocket-relearning-repair-journal-v1','{}');await assert.rejects(prepare(),/其他事务/);});
  await scenario('repeated confirmation cannot repeat recovery',async()=>{const plan=await prepare();await execute(plan);await assert.rejects(execute(plan),/计划已失效/);});
  await scenario('parallel requests are rejected',async()=>{const request=prepare();await assert.rejects(prepare(),/重试/);await request;});
  await scenario('unsubmitted input blocks preparation',async()=>{target.input(true);await assert.rejects(prepare(),/输入/);});
  await scenario('restart during interrupted transaction keeps protection',async()=>{
    await fault('memory-applied');
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/device-sync.js'),'utf8'),target.context);
    assert.throws(()=>target.context.PocketDeviceSync.recoveryReady());
  });
  await scenario('known interrupted transaction can be rechecked and completed',async()=>{
    await fault('complete');
    const firstArchive=JSON.parse(target.store.get(receiptKey)).value.backup;
    await execute(await prepare());
    assert.equal(target.store.get(main),authority);assert.equal(target.store.has(journalKey),false);
    assert.ok(target.options.vault.records.has(firstArchive.id));
  });
  await scenario('unknown old transaction page history stops',async()=>{
    const local=await target.context.PocketLearningBackup.create(),remote=(await target.transport.inspectSync()).snapshot.backup;
    const reference=await target.options.vault.save({local,remote,meta:target.store.get(metaKey)});
    target.store.set(journalKey,JSON.stringify({version:2,uid:'A',rescue:reference}));
    target.store.set('pocket-view-history-v1','[{"page":"unknown"}]');
    await assert.rejects(prepare(),/页面位置/);
  });
  await scenario('corrupt recovery receipt stops',async()=>{target.store.set(receiptKey,'{}');await assert.rejects(prepare());});
  await scenario('input appearing after confirmation stops',async()=>{const plan=await prepare();target.input(true);await assert.rejects(execute(plan),/输入/);});
  await scenario('target position restore failure retains transaction',async()=>{
    target.context.PocketLearningContinuation={canReceive:()=>true,plan:async()=>({envelope:{position:{view:{page:'video-learning'}}}}),renderIncoming(){}};
    target.context.PocketNavigation={current:()=>({page:'home'})};
    await assert.rejects(execute(await prepare()),/学习位置/);assert.ok(target.store.get(journalKey));
  });
  await scenario('unrelated protection mutation during receive stops',async()=>{
    target.options.memory=()=>{target.store.set('pocket-sync-deletion-v1','new protection');return target.memory();};
    await assert.rejects(execute(await prepare()),/其他保护记录/);assert.equal(target.store.get('pocket-sync-deletion-v1'),'new protection');
  });
  async function resetProtection() {
    const marker=JSON.stringify({version:1,status:'complete',uid:'A',failed:false});
    const local=await target.context.PocketLearningBackup.create();
    const binding=JSON.parse(target.store.get(metaKey));
    binding.base=JSON.stringify(target.context.PocketDeviceSync.KEYS.map(key=>[key,local.entries.find(entry=>entry.key===key).content]));
    target.store.set(metaKey,JSON.stringify(binding));
    const safety=await target.options.vault.save({version:1,local,remote:local,handoff:{originalMarker:marker}});
    const head={uid:'A',generation:binding.generation,revision:binding.revision,snapshotId:binding.snapshotId};
    target.store.set('pocket-local-reset-v1',marker);
    target.store.set('pocket-reset-handoff-v1',JSON.stringify({version:1,status:'complete',uid:'A',originalMarker:marker,head,safety}));
    target.store.set('pocket-sync-bootstrap-v1',JSON.stringify({version:1,phase:'uploaded',uid:'A',uploadedHead:head,safety}));
    target.store.set('pocket-cloud-control-v1',JSON.stringify({version:1,owner:'A',generation:binding.generation,bound:true,pause:null}));
    return {marker,safety};
  }
  await scenario('verified historical reset ends only after completion and preserves evidence',async()=>{
    const {marker}=await resetProtection(); const before=state(),plan=await prepare();assert.equal(state(),before);
    await execute(plan);assert.equal(target.store.has('pocket-local-reset-v1'),false);
    const receipt=JSON.parse(target.store.get(receiptKey)).value;assert.equal(receipt.phase,'complete');assert.equal(receipt.resetProof.marker,marker);
    const archive=await target.options.vault.read(receipt.backup);assert.equal(archive.recovery.resetEvidence.handoff.originalMarker,marker);
    assert.ok(target.store.has('pocket-reset-handoff-v1'));assert.ok(target.store.has('pocket-sync-bootstrap-v1'));
    assert.equal(target.store.get(main),authority);assert.equal(JSON.stringify(target.memory()),authority);
    assert.doesNotThrow(()=>target.context.PocketDeviceSync.recoveryReady());await target.sync.archive('load');
    const meta=JSON.parse(target.store.get(metaKey));meta.conflict=true;target.store.set(metaKey,JSON.stringify(meta));
    await execute(await prepare());assert.equal(target.store.get(main),authority);
    meta.conflict=true;target.store.set(metaKey,JSON.stringify({...JSON.parse(target.store.get(metaKey)),conflict:true}));
    await execute(await prepare());assert.equal(target.store.get(main),authority);
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/device-sync.js'),'utf8'),target.context);
    assert.doesNotThrow(()=>target.context.PocketDeviceSync.recoveryReady());
  });
  for (const [name,change] of [
    ['clearing',()=>target.store.set('pocket-local-reset-v1',JSON.stringify({version:1,status:'clearing',uid:'A'}))],
    ['failed',()=>target.store.set('pocket-local-reset-v1',JSON.stringify({version:1,status:'complete',uid:'A',failed:true}))],
    ['damaged',()=>target.store.set('pocket-local-reset-v1','{')],
    ['wrong account',()=>target.store.set('pocket-local-reset-v1',JSON.stringify({version:1,status:'complete',uid:'B'}))],
    ['missing copy',proof=>target.options.vault.records.delete(proof.safety.id)],
    ['corrupt copy',proof=>target.options.vault.records.set(proof.safety.id,'corrupt')],
    ['unresolved related journal',()=>target.store.set('pocket-device-clear-journal-v1','{}')],
    ['unknown baseline',()=>{const meta=JSON.parse(target.store.get(metaKey));meta.base='unknown';target.store.set(metaKey,JSON.stringify(meta));}],
    ['no handoff proof',()=>target.store.delete('pocket-reset-handoff-v1')]
  ]) await scenario('reset refuses '+name,async()=>{const proof=await resetProtection();change(proof);const before=state();await assert.rejects(prepare());assert.equal(state(),before);});
  await scenario('reset cancel preserves all protection',async()=>{await resetProtection();const before=state(),plan=await prepare();await execute({...plan,cancel:true});assert.equal(state(),before);});
  await scenario('reset confirmation invalidated by marker change',async()=>{await resetProtection();const plan=await prepare();target.store.set('pocket-local-reset-v1','{}');await assert.rejects(execute(plan));assert.equal(target.store.get('pocket-local-reset-v1'),'{}');});
  await scenario('reset confirmation invalidated by cloud change',async()=>{await resetProtection();const plan=await prepare(),head=cloud.heads.get('A'),snapshotId=head.snapshotId;head.snapshotId='changed';try{await assert.rejects(execute(plan));assert.ok(target.store.has('pocket-local-reset-v1'));}finally{head.snapshotId=snapshotId;}});
  for (const phase of ['core-written','verified','complete']) await scenario('reset failure keeps marker '+phase,async()=>{const proof=await resetProtection();await fault(phase);assert.equal(target.store.get('pocket-local-reset-v1'),proof.marker);});
  await scenario('reset ordinary receive remains protected',async()=>{await resetProtection();const before=state();await assert.rejects(target.sync.archive('load'));assert.equal(state(),before);});
  await scenario('reset final removal failure preserves transaction and marker',async()=>{
    const proof=await resetProtection(),plan=await prepare(),storage=target.context.localStorage,remove=storage.removeItem;
    storage.removeItem=key=>{if(key==='pocket-local-reset-v1')throw Error('injected reset handoff failure');remove(key);};
    await assert.rejects(execute(plan),/handoff failure/);storage.removeItem=remove;
    assert.equal(target.store.get('pocket-local-reset-v1'),proof.marker);assert.ok(target.store.has(journalKey));
    assert.equal(JSON.parse(target.store.get(receiptKey)).value.phase,'interrupted');
  });
  await scenario('evidence detection covers every recovery blocker without sync journal',async()=>{
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/transaction-evidence.js'),'utf8'),target.context);
    const evidence=target.context.PocketTransactionEvidence;
    for(const key of target.context.PocketDeviceSync.RECOVERY_BLOCKERS){assert.ok(evidence.RECORDS.includes(key));assert.equal(evidence.pending({getItem:entry=>entry===key?'{}':null}),true,key);}
  });
  async function completedConflict(targetReference = false) {
    const local=await target.context.PocketLearningBackup.create(),remote=await target.transport.inspectSync({fresh:true});
    const originalMeta=target.store.get(metaKey),originalText=JSON.stringify(target.context.PocketDeviceSync.KEYS.map(key=>[key,local.entries.find(item=>item.key===key).content]));
    const candidate=JSON.stringify(target.context.PocketDeviceSync.KEYS.map(key=>[key,remote.snapshot.backup.entries.find(item=>item.key===key).content]));
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/conflict-handoff.js'),'utf8'),target.context);
    target.context.PocketConflictHandoff=Object.freeze({...target.context.PocketConflictHandoff,reference:{ipad:sha(originalText),candidate:sha(candidate)}});
    const copy={version:1,kind:'offline-conflict-20261204',uid:'A',role:'ipad',local,remote:remote.snapshot.backup,upload:remote.snapshot.backup,originalText,originalMeta};
    const safety=await target.options.vault.save(copy);
    const operation={version:1,kind:copy.kind,uid:'A',role:'ipad',phase:'done',head:remote.head,safety,completedAt:Date.now()};
    if(targetReference)operation.targetReference=await target.options.vault.save({version:1,kind:copy.kind+'-target',uid:'A',role:'ipad',target:copy.upload});
    target.store.set('pocket-conflict-handoff-20261204-v1',JSON.stringify(operation));return {copy,operation};
  }
  await scenario('completed reset and conflict evidence coexist with verified upload alternative',async()=>{
    await resetProtection();const {operation}=await completedConflict();const original=target.store.get('pocket-conflict-handoff-20261204-v1');
    await execute(await prepare());assert.equal(target.store.get(main),authority);assert.equal(target.store.get('pocket-conflict-handoff-20261204-v1'),original);
    const receipt=JSON.parse(target.store.get(receiptKey)).value,archive=await target.options.vault.read(receipt.backup);
    assert.equal(archive.recovery.conflictProof.targetEvidence,'verified-upload');assert.equal(receipt.conflictProof.raw,original);
    assert.equal(archive.recovery.conflictEvidence.copy.uid,operation.uid);
  });
  await scenario('completed conflict target reference is actually verified',async()=>{await completedConflict(true);await execute(await prepare());const receipt=JSON.parse(target.store.get(receiptKey)).value;assert.equal(receipt.conflictProof.targetRead,'read');assert.equal(receipt.conflictProof.targetEvidence,'target-reference');});
  for(const [name,change] of [
    ['applying',proof=>{proof.operation.phase='applying';}],
    ['wrong uid',proof=>{proof.operation.uid='B';}],
    ['missing source copy',proof=>target.options.vault.records.delete(proof.operation.safety.id)],
    ['unknown target',async proof=>{delete proof.copy.upload;proof.operation.safety=await target.options.vault.save(proof.copy);}],
    ['wrong generation',proof=>{proof.operation.head={...proof.operation.head,generation:'unknown'};}]
  ])await scenario('historical conflict blocks '+name,async()=>{const proof=await completedConflict();await change(proof);target.store.set('pocket-conflict-handoff-20261204-v1',JSON.stringify(proof.operation));const before=state();await assert.rejects(prepare());assert.equal(state(),before);});
  await scenario('history confirmation cannot outlive changed completion evidence',async()=>{const proof=await completedConflict();const plan=await prepare();proof.operation.completedAt++;target.store.set('pocket-conflict-handoff-20261204-v1',JSON.stringify(proof.operation));await assert.rejects(execute(plan),/计划已失效/);});
  async function positionFixture(change = () => {}) {
    const view={page:'video-learning',view:'question',learningMode:'bottomUp',underlying:{page:'learning'}};
    const task={type:'learning',materialId:'A',step:'output',group:0,run:0};
    const anchor={kind:'video-guidance',mode:'question',position:3,question:2,task};
    const actual={...view,context:{...task},outputPage:'',underlying:{page:'learning',context:{...task},outputPage:'',draftPage:null,sourceContext:null}};
    const fixture={view,anchor,actual,unavailable:false};change(fixture);
    target.context.PocketNavigation={current:()=>actual};
    target.context.PocketLearningContinuation={canReceive:()=>true,plan:async()=>({envelope:{position:{view,anchor:fixture.anchor}}}),renderIncoming(){},
      localScene(input){if(fixture.unavailable)return null;return {view:{page:input.page,view:input.view,learningMode:input.learningMode,underlying:{page:input.underlying.page},...(input.outputPage!==undefined?{outputPage:input.outputPage}:{})},anchor:{...anchor,question:input.isolatedQuestion||2}};}};
    return execute(await prepare());
  }
  await scenario('normalized navigation additions retain exact position and task',async()=>{await positionFixture();assert.equal(JSON.parse(target.store.get(receiptKey)).value.phase,'complete');});
  for(const [name,change] of [
    ['same page wrong task',fixture=>{fixture.actual.context.materialId='other-task';}],
    ['wrong underlying task',fixture=>{fixture.actual.underlying.context.materialId='other-task';}],
    ['wrong learning checkpoint',fixture=>{fixture.actual.isolatedQuestion=3;}],
    ['wrong route',fixture=>{fixture.actual.view='continuous';}],
    ['missing anchor',fixture=>{fixture.anchor=null;}],
    ['malformed anchor',fixture=>{fixture.anchor=[];}],
    ['unverifiable scene',fixture=>{fixture.unavailable=true;}]
  ])await scenario('position verification rejects '+name,async()=>{await assert.rejects(positionFixture(change),/位置|任务|anchor/);assert.ok(target.store.has(journalKey));assert.notEqual(JSON.parse(target.store.get(receiptKey)).value.phase,'complete');});
  console.log(JSON.stringify({passed:results.length,results},null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
