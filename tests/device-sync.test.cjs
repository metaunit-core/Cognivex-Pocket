'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const fixture = require('./helpers/pocket-cloud-fixture.cjs');
const makeVault = require('./helpers/sync-vault.cjs');
const source = fs.readFileSync(path.join(__dirname, '../js/device-sync.js'), 'utf8');
const key = 'cognivex-pocket-state';
const generation = 'isolated_sync_generation_01';
const cloud = fixture.remote();
const watchers = new Set();
let watches = 0;
let failReadback = false;
const oldCommit = cloud.adapter.commit;
cloud.adapter.commit = async (...args) => {
  const [uid] = args;
  await oldCommit(...args);
  cloud.heads.get(uid).generation = generation;
  for (const watch of watchers) watch();
};
cloud.adapter.generation = async uid => ({ uid, generation, protocolVersion: 3, rulesVerified: true, lastRevision: cloud.heads.get(uid)?.revision || 0 });
cloud.adapter.watchHead = (uid, changed) => { watches++; watchers.add(changed); return () => watchers.delete(changed); };
const originalChunk = cloud.adapter.chunk;
cloud.adapter.chunk = async (...args) => {
  const result = await originalChunk(...args);
  return failReadback ? { ...result, content: 'corrupted' } : result;
};
function device(existing) {
  const base = fixture.local(cloud, fixture.initial(), existing);
  base.engine.dispose();
  vm.runInContext(source, base.context);
  base.context.PocketVideoLearning = { records: state => state.videoLearning.records };
  const timers = new Map(); let timerId = 0, input = false, memory = JSON.parse(base.store.get(key)), applied = 0;
  let failMemory = false;
  const transport = base.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true });
  const vault = makeVault();
  const options = { transport, vault, adapter: cloud.adapter, activationAllowed: true,
    online: () => !cloud.stats.fail, hasInput: () => input,
    exclusive: work => work(),
    applyMemory(value) { if (failMemory) { failMemory = false; throw Error('render failed'); } memory = value; applied++; },
    setTimeout(fn) { const id = ++timerId; timers.set(id, fn); return id; }, clearTimeout: id => timers.delete(id) };
  const sync = base.context.PocketDeviceSync.create(options);
  return { ...base, transport, sync, options, timers,
    input(value) { input = value; }, memoryFail() { failMemory = true; }, memory: () => memory, applied: () => applied,
    async login() { await transport.setUser({uid:'A'}); await sync.setUser({uid:'A'}); },
    async initialize() { const preview = await sync.inspect(); await sync.initialize(preview, {confirmed:true,authority:'ipad',differencesReviewed:true,restoreTestConfirmed:true,phoneReceptionConfirmed:true,phoneReceivedBackup:preview.local,backups:{ipad:preview.local,phone:preview.local,cloud:preview.remote.snapshot.backup}}); },
    edit(change) { const current = JSON.parse(base.store.get(key)); return base.context.PocketStorage.updateState(current, change); },
    async stop() { await sync.dispose(); transport.dispose(); },
    async fire() { const fn = [...timers.values()].pop(); timers.clear(); if (fn) await fn(); }
  };
}
(async () => {
  const deviceA = device();
  await deviceA.login();
  await deviceA.transport.bindLocal(await deviceA.transport.compare());
  assert.equal(cloud.stats.commits, 1);
  const deviceB = device(); await deviceB.login();
  const firstPreview = await deviceA.sync.inspect();
  await assert.rejects(deviceA.sync.initialize(firstPreview,{confirmed:false,backups:[]}),/三份备份/);
  const richerState = JSON.parse(firstPreview.local.rawState);
  richerState.materials.push({id:'ipad-protected',groups:[]});
  const richer = await deviceA.context.PocketLearningBackup.createFromEntries(firstPreview.local.entries.map(({key:entryKey,content})=>({key:entryKey,content:entryKey===key?JSON.stringify(richerState):content})));
  const initialBytes = deviceA.store.get(key), initialCommits = cloud.stats.commits;
  await assert.rejects(deviceA.sync.initialize(firstPreview,{confirmed:true,authority:'ipad',differencesReviewed:true,restoreTestConfirmed:true,phoneReceptionConfirmed:true,phoneReceivedBackup:richer,backups:{ipad:richer,phone:firstPreview.local,cloud:firstPreview.remote.snapshot.backup}}),/权威数据/);
  assert.equal(deviceA.store.get(key),initialBytes);
  assert.equal(cloud.stats.commits,initialCommits);
  assert.equal(deviceA.store.has('pocket-device-sync-v1'),false);
  await deviceA.initialize(); await deviceB.initialize();
  assert.equal(watches, 2);
  for (const target of [deviceA,deviceB]) {
    const storage = target.context.PocketEnvironment.requireStorage(), setItem = storage.setItem;
    storage.setItem = (entryKey,value) => {
      const length = [...target.store].filter(([key])=>key!==entryKey).reduce((total,[,content])=>total+content.length,0) + String(value).length;
      if (length > 2000000) throw Error('isolated localStorage quota');
      setItem(entryKey,value);
    };
  }
  deviceA.edit(state=>{state.future.padding='x'.repeat(800000);});
  assert.match(deviceA.sync.view().status,/正在同步/,'a local save must invalidate the previous success message immediately');
  const largeBackup = await deviceA.context.PocketLearningBackup.create();
  assert.ok(Buffer.byteLength(JSON.stringify(largeBackup)) > 1600000);
  await deviceA.sync.retry(); await deviceB.sync.retry();
  assert.equal(deviceB.memory().future.padding.length,800000);
  const beforeSafetyFailure = deviceB.store.get(key);
  deviceA.edit(state=>{state.future.padding='y'.repeat(800000);});
  await deviceA.sync.retry(); deviceB.options.vault.fail(true);
  await deviceB.sync.retry();
  assert.equal(deviceB.store.get(key),beforeSafetyFailure,'safety quota failure must not change learning data');
  assert.match(deviceB.sync.view().status,/失败/);
  deviceB.options.vault.fail(false); await deviceB.sync.retry();
  assert.equal(deviceB.memory().future.padding[0],'y');
  const largeCopy = await deviceB.options.vault.read(JSON.parse(deviceB.store.get('pocket-device-sync-v1')).rescueKey);
  assert.equal(JSON.parse(largeCopy.remote.rawState).future.padding.length,800000);
  assert.equal(deviceB.store.has('pocket-device-sync-journal-v1'),false);
  deviceA.edit(state=>{delete state.future.padding;});
  await deviceA.sync.retry(); await deviceB.sync.retry();
  let releaseRead, enteredRead;
  const entered = new Promise(resolve=>{enteredRead=resolve;}), held = new Promise(resolve=>{releaseRead=resolve;});
  const race = deviceA.context.PocketDeviceSync.create({...deviceA.options,transport:{...deviceA.transport,async inspectSync(){const value=await deviceA.transport.inspectSync();enteredRead();await held;return value;}}});
  await race.setUser({uid:'A'});
  const pendingRead = race.retry(); await entered;
  const staleUser = race.setUser({uid:'obsolete-account'}), latestUser = race.setUser({uid:'latest-account'});
  releaseRead(); await Promise.all([pendingRead,staleUser,latestUser]);
  assert.equal(watchers.size,3,'only the latest account may retain a listener');
  await race.dispose(); assert.equal(watchers.size,2);
  const nav = deviceB.store.get('pocket-last-view-v1');
  const beforeCreateApplied = deviceB.applied();
  deviceB.store.set('pocket-view-history-v1', '[{"page":"different-device-page"}]');
  deviceA.edit(state => state.materials.push({id:'B',title:'new material',groups:[{id:'b1',runs:[]}]}));
  await deviceA.sync.retry(); await deviceB.fire();
  assert.equal(deviceB.memory().materials.length, 2);
  assert.equal(deviceB.store.get('pocket-last-view-v1'), nav);
  assert.equal(deviceB.store.get('pocket-view-history-v1'), '[{"page":"different-device-page"}]');
  assert.equal(deviceB.applied(), beforeCreateApplied + 1);
  const afterCreate = cloud.stats.commits;
  await deviceA.sync.retry(); await deviceB.sync.retry();
  assert.equal(cloud.stats.commits, afterCreate, 'no own-upload or navigation feedback loop');
  deviceB.edit(state => {
    state.materials[0].title = 'edited on tablet';
    state.materials[0].groups[0].latestDurationMinutes = 12;
    state.materials[0].groups[0].latestAccuracyRatio = '8/10';
    state.materials[0].groups[0].runs.push({startedAt:3,completedAt:4});
    state.currentSession.currentRunIndex = 1;
    state.videoLearning = {version:1,records:[],guidance:{intro:1,continuous:3,question:2,currentQuestion:7,questionStepVersion:5}};
    state.dailyReverseReview = {round:{id:'daily-1',currentTaskIndex:1}};
    state.focusReview = {version:1,questions:[],groups:[],session:null};
    state.review.roundHistory.push({id:'history-1'});
  });
  deviceB.context.PocketVideoLearning = { records: state => state.videoLearning.records };
  await deviceB.sync.retry(); await deviceA.sync.retry();
  assert.equal(deviceA.memory().materials[0].title, 'edited on tablet');
  assert.equal(deviceA.memory().currentSession.currentRunIndex, 1);
  assert.equal(deviceA.memory().videoLearning.guidance.currentQuestion, 7);
  assert.equal(deviceA.memory().dailyReverseReview.round.currentTaskIndex, 1);
  assert.equal(deviceA.memory().materials[0].groups[0].latestDurationMinutes, 12);
  const sameState = JSON.parse(deviceA.store.get(key));
  deviceA.context.PocketVideoLearning = { records: state => state.videoLearning.records };
  deviceA.input(true);
  deviceB.edit(state => {state.materials[0].title = 'remote while typing';});
  await deviceB.sync.retry(); await deviceA.sync.retry();
  assert.equal(JSON.parse(deviceA.store.get(key)).materials[0].title, sameState.materials[0].title);
  assert.match(deviceA.sync.view().reason, /输入/);
  deviceA.input(false); await deviceA.sync.retry();
  assert.equal(deviceA.memory().materials[0].title, 'remote while typing');
  cloud.stats.fail = true;
  deviceA.edit(state => {state.materials[0].title = 'offline edit';});
  await deviceA.sync.retry(); assert.match(deviceA.sync.view().status, /离线/);
  cloud.stats.fail = false;
  await deviceA.sync.retry(); await deviceB.sync.retry();
  assert.equal(deviceB.memory().materials[0].title, 'offline edit');
  deviceB.store.set('pocket-training-sop-model-v1', JSON.stringify({purpose:'tablet model'}));
  deviceB.context.PocketCloudSignal.saved('pocket-training-sop-model-v1');
  await deviceB.sync.retry(); await deviceA.sync.retry();
  assert.match(deviceA.store.get('pocket-training-sop-model-v1'), /tablet model/);
  deviceB.store.set('pocket-listening-start-v1', JSON.stringify({ subject: 'isolated learning', continued: true }));
  deviceB.context.PocketCloudSignal.saved('pocket-listening-start-v1');
  await deviceB.sync.retry(); await deviceA.sync.retry();
  assert.equal(deviceA.store.get('pocket-listening-start-v1'), deviceB.store.get('pocket-listening-start-v1'));
  deviceB.edit(state => {state.materials[0].title='rollback check';});
  await deviceB.sync.retry();
  const beforeRollback = deviceA.store.get(key);
  deviceA.memoryFail(); await deviceA.sync.retry();
  assert.equal(deviceA.store.get(key), beforeRollback);
  assert.equal(deviceA.store.has(deviceA.context.PocketDeviceSync.JOURNAL), false);
  await deviceA.sync.retry();
  assert.equal(deviceA.memory().materials[0].title, 'rollback check');
  deviceA.edit(state => {
    state.materials = state.materials.filter(material => material.id !== 'B');
    deviceA.context.PocketDeviceSync.authorizeDeletion(state);
  });
  await deviceA.sync.retry(); await deviceB.sync.retry();
  assert.equal(deviceB.memory().materials.length, 1, 'business-authorized deletion is transmitted');
  const reopenStore = deviceB.store;
  await deviceB.stop();
  const reopened = device(reopenStore); reopened.context.PocketVideoLearning = { records: state => state.videoLearning.records };
  await reopened.login(); await reopened.sync.retry();
  assert.equal(watchers.size, 2, 'reopen does not leak old listener');
  deviceA.edit(state => {state.materials[0].title='phone simultaneous';});
  reopened.edit(state => {state.materials[0].title='tablet simultaneous';});
  await deviceA.sync.retry(); await reopened.sync.retry();
  assert.match(reopened.sync.view().status, /冲突/);
  assert.equal(JSON.parse(reopened.store.get(key)).materials[0].title,'tablet simultaneous');
  assert.ok(reopened.options.vault.records.size > 0);
  assert.equal(JSON.parse(reopened.store.get('pocket-device-sync-v1')).rescueKey.kind,'indexeddb');
  const commitsAtConflict = cloud.stats.commits;
  reopened.edit(state => {state.materials[0].title='still editable';});
  await reopened.sync.retry(); assert.equal(cloud.stats.commits, commitsAtConflict);
  const locked = reopened.context.PocketDeviceSync.create({...reopened.options, activationAllowed:false});
  await locked.setUser({uid:'A'});
  await assert.rejects(locked.initialize({},{}), /生产自动同步/);
  assert.equal(watchers.size,2);
  await locked.dispose(); await reopened.stop();
  deviceA.edit(state => {state.materials[0].groups[0].runs=[];});
  await deviceA.sync.retry(); assert.match(deviceA.sync.view().status,/冲突/,'unapproved history reduction is not uploaded');
  await deviceA.stop(); assert.equal(watchers.size,0);
  const corrupt = device(); await corrupt.login(); failReadback=true;
  await assert.rejects(corrupt.sync.inspect(), /损坏/); failReadback=false;
  await corrupt.stop();
  const rawOriginal = JSON.stringify(fixture.initial());
  const partialBytes = JSON.stringify({...fixture.initial(),future:{preserve:'newer local bytes'}});
  const interrupted = new Map([[key,partialBytes],['pocket-training-sop-model-v1','partial model'],
    ['pocket-device-sync-journal-v1',JSON.stringify({version:1,original:[{key,content:rawOriginal},{key:'pocket-training-sop-model-v1',content:'{"purpose":"original"}'}],meta:null})]]);
  const recovered = device(interrupted);
  assert.equal(recovered.store.get(key),partialBytes);
  assert.equal(recovered.store.get('pocket-training-sop-model-v1'),'partial model');
  assert.equal(recovered.store.has('pocket-device-sync-journal-v1'),true);
  assert.throws(()=>recovered.context.PocketCloudSignal.ensureReady(),/未完成同步日志/);
  await recovered.stop();
  const indexedMarker = JSON.stringify({version:2,rescue:JSON.parse(deviceA.store.get('pocket-device-sync-v1')).rescueKey,uid:'A'});
  const interruptedIndexed = device(new Map([[key,partialBytes],['pocket-device-sync-journal-v1',indexedMarker]]));
  assert.equal(interruptedIndexed.store.get(key),partialBytes);
  assert.equal(interruptedIndexed.store.get('pocket-device-sync-journal-v1'),indexedMarker);
  assert.throws(()=>interruptedIndexed.context.PocketCloudSignal.ensureReady(),/未完成同步日志/);
  await interruptedIndexed.stop();
  const damaged = device(new Map([[key,rawOriginal],['pocket-device-sync-journal-v1','damaged journal']]));
  assert.throws(()=>damaged.context.PocketCloudSignal.ensureReady(),/同步恢复未完成/);
  damaged.context.PocketStorage.loadState();
  assert.throws(()=>damaged.context.PocketStorage.saveState(fixture.initial()),/同步恢复未完成/);
  assert.equal(damaged.store.get(key),rawOriginal);
  await damaged.stop();
  console.log('PASS isolated two-device real snapshot transport: bidirectional create/edit/delete, Run/review/video/metrics/model, navigation exclusion, no feedback upload, input protection, offline/reopen, rollback, conflict persistence, production lock, integrity and disposal.');
})().catch(error => {console.error(error);process.exitCode=1;});
