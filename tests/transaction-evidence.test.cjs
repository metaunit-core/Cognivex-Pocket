'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');
const sha = value => createHash('sha256').update(value).digest('hex');
const main = 'cognivex-pocket-state', model = 'pocket-training-sop-model-v1';
const coreKeys = [main, model, 'pocket-listening-start-v1'];
const copy = value => JSON.parse(JSON.stringify(value));
(async () => {
  let writes = 0;
  const store = new Map(), reads = new Set();
  const storage = { getItem(key) { assert.ok(!/firebase|authUser|token|password/i.test(key), 'authentication storage must never be read'); reads.add(key); return store.get(key) ?? null; }, setItem() { writes++; throw Error('ForbiddenWrite'); }, removeItem() { writes++; throw Error('ForbiddenRemoval'); } };
  const context = vm.createContext({ crypto: webcrypto, TextEncoder, setTimeout, clearTimeout, PocketEnvironment: { requireStorage: () => storage, prefix: 'isolated:' }, PocketDeviceSync: { KEYS: coreKeys }, PocketBuild: { register() {}, view: () => ({ state: 'verified', loaderBuild: 'isolated-executed-code' }) } });
  for (const name of ['learning-backup', 'transaction-evidence']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8'), context);
  const api = context.PocketTransactionEvidence, native = context.PocketLearningBackup;
  const state = { version: 1, review: { lastReviewedAt: null }, currentSession: null, materials: [{ id: 'isolated-material', title: 'original', groups: [{ id: 'isolated-group', runs: [] }] }] };
  const oldEntries = native.KEYS.map(({ key }) => ({ key, content: key === main ? JSON.stringify(state) : null }));
  const original = await native.createFromEntries(oldEntries);
  const targetState = copy(state); targetState.materials[0].title = 'target';
  const target = await native.createFromEntries(oldEntries.map(entry => ({ ...entry, content: entry.key === main ? JSON.stringify(targetState) : entry.key === model ? '{"practice":"target"}' : entry.content })));
  const core = backup => JSON.stringify(coreKeys.map(key => [key, backup.entries.find(entry => entry.key === key).content]));
  const raw = JSON.stringify({ version: 1, local: original, remote: target, meta: JSON.stringify({ base: core(original), conflict: true }) });
  const reference = { version: 1, kind: 'indexeddb', id: 'sync-11111111-1111-4111-8111-111111111111', checksum: sha(raw) };
  const record = { id: reference.id, version: 1, text: raw, checksum: sha(raw), createdAt: 123 };
  let openCount, aborted, transactionModes, databaseMode, returnedRecord;
  const dbName = 'isolated:pocket-sync-safety-v1';
  const indexedDB = {
    async databases() { return databaseMode === 'missing-db' ? [] : [{ name: dbName, version: 1 }]; },
    open(name, version) {
      openCount++; assert.equal(name, dbName); assert.equal(version, undefined, 'read-only open must not request an upgrade');
      const request = {};
      setTimeout(() => {
        if (databaseMode === 'upgrade') { request.transaction = { abort() { aborted++; } }; request.onupgradeneeded(); return; }
        request.result = { objectStoreNames: { contains: name => name === 'copies' }, close() {}, transaction(name, mode) {
          transactionModes.push(mode); assert.equal(mode, 'readonly'); assert.equal(name, 'copies');
          const operation = { objectStore: () => ({ get(id) { assert.equal(id, reference.id); const result = { result: returnedRecord }; setTimeout(() => operation.oncomplete(), 0); return result; } }) }; return operation;
        } }; request.onsuccess();
      }, 0); return request;
    }
  };
  let memory, cloudChanged, localChanged;
  const head = { uid: 'isolated-user', revision: 14, generation: 'isolated-generation', snapshotId: 'isolated-snapshot', dataHash: sha(JSON.stringify(target.entries.map(entry => [entry.key, entry.content]))) };
  const generation = { generation: head.generation, lastRevision: 14, protocolVersion: 3, rulesVerified: true };
  const remote = { uid: head.uid, head, generation, snapshot: { backup: target, report: { valid: true }, manifest: { ...head } } };
  const readRemote = async ({ metadataOnly }) => {
    if (!metadataOnly && localChanged) { const changed = copy(state); changed.newLearning = true; store.set(main, JSON.stringify(changed)); }
    const result = copy(remote);
    if (metadataOnly && cloudChanged) { result.head.revision++; result.generation.lastRevision++; }
    return result;
  };
  function reset(backup = original, journalKey = api.JOURNALS[1]) {
    store.clear(); backup.entries.forEach(entry => { if (entry.content !== null) store.set(entry.key, entry.content); });
    store.set('pocket-device-sync-v1', JSON.stringify({ base: core(original), conflict: true }));
    store.set(journalKey, JSON.stringify({ version: 2, rescue: reference, uid: head.uid, ...(journalKey === api.JOURNALS[0] ? { scope: 'relearning' } : {}) }));
    memory = JSON.parse(backup.rawState); openCount = aborted = 0; transactionModes = []; databaseMode = 'present'; returnedRecord = copy(record); cloudChanged = localChanged = false;
  }
  async function collect() {
    const before = JSON.stringify([...store]), beforeMemory = JSON.stringify(memory);
    const result = await api.collect({ storage, indexedDB, memory: () => memory, identity: () => ({ uid: head.uid }), readRemote });
    if (!localChanged) assert.equal(JSON.stringify([...store]), before);
    assert.equal(JSON.stringify(memory), beforeMemory); assert.equal(writes, 0);
    const text = JSON.stringify(result), parsed = JSON.parse(text), checksum = parsed.checksum; delete parsed.checksum;
    assert.equal(sha(JSON.stringify(parsed)), checksum.value);
    assert.equal(result.recoveryAuthorized, false); assert.equal(result.transactionOutcome, 'not-determined');
    assert.ok(transactionModes.every(mode => mode === 'readonly'));
    return result;
  }
  reset(); assert.equal(api.pending(storage), true); let result = await collect();
  assert.equal(result.collectionComplete, true); assert.equal(result.transactions[1].comparisons.currentEqualsOriginalCore, true); console.log('PASS A original data + journal; no restore inferred');
  reset(); store.set(main, target.rawState); result = await collect();
  assert.equal(result.transactions[1].comparisons.currentEqualsOriginalCore, false); assert.equal(result.transactions[1].comparisons.currentEqualsTargetCore, false); console.log('PASS B partial core state captured');
  reset(target); memory = copy(state); result = await collect(); assert.equal(result.memory.comparison.beforeEqualsPersisted, false); console.log('PASS C storage target + stale memory captured');
  reset(target); store.set('pocket-device-sync-v1', JSON.stringify({ base: core(target), conflict: false })); result = await collect(); assert.equal(result.transactions[1].comparisons.bindingBaselineEqualsTargetCore, true); console.log('PASS D completed data/binding + remaining journal preserved');
  reset(original, api.JOURNALS[0]); result = await collect(); assert.equal(result.transactions[0].journal.scope, 'relearning'); console.log('PASS E historical repair journal preserved');
  for (const failure of ['missing-db', 'missing-record', 'corrupt-record', 'invalid-backup', 'upgrade']) {
    reset(); databaseMode = failure;
    if (failure === 'missing-record') returnedRecord = undefined;
    if (failure === 'corrupt-record') returnedRecord.text += 'corruption';
    if (failure === 'invalid-backup') {
      const damaged = JSON.parse(raw); damaged.local.rawState += 'damage'; returnedRecord.text = JSON.stringify(damaged); returnedRecord.checksum = sha(returnedRecord.text);
      const journal = JSON.parse(store.get(api.JOURNALS[1])); journal.rescue.checksum = returnedRecord.checksum; store.set(api.JOURNALS[1], JSON.stringify(journal));
    }
    result = await collect(); assert.equal(result.collectionComplete, false);
    if (failure === 'missing-db') assert.equal(openCount, 0);
    if (failure === 'upgrade') assert.equal(aborted, 1);
  }
  console.log('PASS F missing database/record, checksum corruption, invalid inner backup, aborted upgrade; no writes');
  reset(); cloudChanged = true; result = await collect(); assert.equal(result.stability.cloud.changed, true); assert.equal(result.collectionComplete, false); console.log('PASS G cloud version changed during export');
  reset(); localChanged = true; result = await collect(); assert.equal(result.stability.local.changed, true); assert.ok(result.local.after); assert.equal(result.collectionComplete, false); console.log('PASS H local changes preserved and flagged');
  reset(); result = await api.collect({ storage, indexedDB: {}, memory: () => memory, identity: () => ({ uid: head.uid }), readRemote }); assert.equal(result.transactions[1].safety.status, 'unverified'); assert.equal(result.collectionComplete, false);
  reset(); result = await api.collect({ storage, indexedDB, memory: () => memory, identity: () => null, readRemote: async () => { throw Object.assign(Error('AccountNotReady'), { code: 'EVIDENCE_NOT_LOGGED_IN' }); } }); assert.equal(result.cloud.status, 'unverified'); assert.equal(result.collectionComplete, false);
  reset(); store.delete(api.JOURNALS[1]);
  const controlledArchive = {...JSON.parse(raw),recovery:{id:'isolated-recovery',target:head}};
  returnedRecord.text = JSON.stringify(controlledArchive); returnedRecord.checksum = sha(returnedRecord.text);
  const controlledValue = {version:1,id:'isolated-recovery',uid:head.uid,target:head,phase:'prepared',backup:{...reference,checksum:returnedRecord.checksum}};
  store.set('pocket-controlled-cloud-recovery-v1',JSON.stringify({value:controlledValue,checksum:sha(JSON.stringify(controlledValue))}));
  assert.equal(api.pending(storage),true); result = await collect(); assert.equal(result.transactions[2].status,'verified'); assert.equal(result.collectionComplete,true);
  controlledArchive.recovery.id='wrong-reference'; returnedRecord.text=JSON.stringify(controlledArchive); returnedRecord.checksum=sha(returnedRecord.text);
  controlledValue.backup.checksum=returnedRecord.checksum; store.set('pocket-controlled-cloud-recovery-v1',JSON.stringify({value:controlledValue,checksum:sha(JSON.stringify(controlledValue))}));
  result=await collect(); assert.equal(result.transactions[2].status,'failed'); assert.equal(result.collectionComplete,false);
  console.log('PASS controlled recovery receipt-only export and archive identity verification, no writes');
  for (const key of [...api.PROTECTIONS,'pocket-reset-handoff-v1','pocket-current-receive-finish-v1']) {
    reset();store.delete(api.JOURNALS[1]);store.set(key,JSON.stringify({version:1,status:'complete',uid:head.uid,safety:reference}));
    assert.equal(api.pending(storage),true,key);result=await collect();
    assert.ok(result.local.records.some(entry=>entry.key===key && entry.content!==null));
    const protection=result.protections.find(entry=>entry.key===key);assert.ok(protection,key);
    assert.equal(protection.safety[0].result.status,'verified');assert.equal(result.collectionComplete,false);
  }
  reset();store.delete(api.JOURNALS[1]);store.set('pocket-local-reset-v1','{');result=await collect();assert.equal(result.protections[0].status,'failed');assert.equal(api.pending(storage),true);
  console.log('PASS protection-only export covers all recovery blockers, reset/handoff/finish and malformed records without writes');
  assert.equal(writes, 0); console.log('PASS incomplete/unverified evidence remains exportable; strict storage allowlist; no auth reads, writes, uploads or memory mutation.');
})().catch(error => { console.error(error); process.exitCode = 1; });
