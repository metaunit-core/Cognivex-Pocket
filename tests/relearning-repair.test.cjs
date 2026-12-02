'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { local, bind, initial } = require('./helpers/pocket-cloud-fixture.cjs');
const { fenced } = require('./helpers/pocket-generation-fixture.cjs');
const makeVault = require('./helpers/sync-vault.cjs');
const load = (device, name) => vm.runInContext(fs.readFileSync('js/' + name + '.js', 'utf8'), device.context);
const key = 'cognivex-pocket-state', confirmation = { confirmed: true, phoneReceivedConfirmed: true, discardRelearningConfirmed: true };
(async () => {
  const cloud = fenced(); cloud.rotate('isolated-relearning-repair'); cloud.adapter.watchHead = () => () => {};
  const ipad = local(cloud);
  if (process.env.POCKET_ISOLATED_IPAD_BACKUP) {
    const empty = initial(); empty.materials = []; empty.currentSession = null;
    ipad.store.set(key, JSON.stringify(empty)); ipad.store.delete('pocket-training-sop-model-v1');
  }
  await bind(ipad);
  const head = cloud.heads.get('A'); head.revision = 3; cloud.cycles.get('A').lastRevision = 3; cloud.cycles.get('A').protocolVersion = 3;
  cloud.manifests.get('A/' + head.snapshotId).revision = 3;
  const oldCloud = (await ipad.engine.inspectSync()).snapshot.backup; ipad.engine.dispose();
  ipad.context.document = { getElementById: () => null };
  for (const name of ['grouping', 'video-learning', 'review-ui']) load(ipad, name);
  if (process.env.POCKET_ISOLATED_IPAD_BACKUP) {
    const supplied = JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP, 'utf8'));
    assert.equal((await ipad.context.PocketLearningBackup.verify(JSON.stringify(supplied))).valid, true);
    for (const entry of supplied.entries) entry.content === null ? ipad.store.delete(entry.key) : ipad.store.set(entry.key, entry.content);
  } else {
    const state = JSON.parse(ipad.store.get(key));
    state.relearning = { version: 3, id: 'authority-complete', startedAt: 1, completedAt: 2, index: 0, queue: [{ taskId: 'old', materialId: 'A', sourceStamp: 'old', startedAt: 1, learningCompletedAt: 2 }], phase: 'complete', reviewRounds: [] };
    ipad.store.set(key, JSON.stringify(state));
  }
  load(ipad, 'sync-bootstrap');
  const authority = await ipad.context.PocketLearningBackup.create();
  const transport = ipad.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await transport.setUser({ uid: 'A' });
  const authorityFileHash = await ipad.context.PocketCloudBackup.sha(JSON.stringify(authority));
  const options = { uid: 'A', activationAllowed: true, uploadOnly: true, receiveAllowed: true, initialHead: { ...head }, authorityFileHash, exclusive: work => work(), hasInput: () => false };
  const vault = makeVault(), backups = { policy: 'ipad-authority-v1', ipad: authority, cloud: oldCloud };
  const evidence = { authority: 'ipad', confirmed: true, differencesReviewed: true, restoreTestConfirmed: true, offDeviceCopiesConfirmed: true, discardPhoneConfirmed: true, reviewedSourceChecksums: { cloud: oldCloud.checksum.value } };
  const uploader = ipad.context.PocketSyncBootstrap.create({ ...options, transport, vault });
  await uploader.prepareUpload(backups, evidence); const uploaded = await uploader.upload();
  let receiver = local(cloud); receiver.engine.dispose();
  await receiver.context.PocketDataDeletion.clearLocal(receiver.store.get(key));
  receiver = local(cloud, null, receiver.store); receiver.engine.dispose();
  receiver.context.document = { getElementById: () => null };
  for (const name of ['grouping', 'video-learning', 'review-ui']) load(receiver, name);
  receiver.context.PocketStorage.saveState(initial());
  load(receiver, 'sync-bootstrap');
  const receiverTransport = receiver.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await receiverTransport.setUser({ uid: 'A' });
  const controller = receiver.context.PocketSyncBootstrap.create({ ...options, vault, transport: receiverTransport, applyMemory() {} });
  await controller.receive(backups, { ...evidence, phoneProtectionHandoffConfirmed: true }, uploaded.head);
  const boundStore = new Map(receiver.store), cloudBefore = { commits: cloud.stats.commits, writes: cloud.stats.writes };
  const nativeHead = cloud.adapter.head;
  async function scenario(mode) {
    const device = local(cloud, null, new Map(boundStore)); device.engine.dispose(); load(device, 'sync-bootstrap'); load(device, 'device-sync');
    device.context.document = { getElementById: () => null };
    for (const name of ['grouping', 'video-learning', 'review-ui']) load(device, name);
    device.context.PocketSyncBootstrap = { ...device.context.PocketSyncBootstrap, reference: { ...device.context.PocketSyncBootstrap.reference, receivedHead: uploaded.head } };
    const state = JSON.parse(device.store.get(key));
    state.relearning = { ...state.relearning, id: 'phone-new-task', startedAt: 3, completedAt: null, phase: 'learning', engine: { materials: [] } };
    device.store.set(key, JSON.stringify(state));
    const original = device.store.get(key), protection = ['pocket-local-reset-v1', 'pocket-reset-handoff-v1', 'pocket-sync-bootstrap-v1'].map(name => [name, device.store.get(name)]);
    const bridge = device.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await bridge.setUser({ uid: 'A' });
    let memory = state, memoryCalls = 0, repairedReads = 0;
    const candidate = authority.rawState;
    const localVault = { ...vault };
    if (mode === 'quota') localVault.save = async () => { throw Error('quota'); };
    if (mode === 'bad-copy') localVault.read = async reference => { const copy = await vault.read(reference); if (copy.kind === 'phone-relearning-repair-v1') copy.local.rawState = '{}'; return copy; };
    const adapter = { ...cloud.adapter, head: async uid => {
      const value = await nativeHead(uid);
      if (mode === 'head-change' && device.store.get(key) === candidate) return { ...value, revision: 5 };
      return value;
    } };
    const sync = device.context.PocketDeviceSync.create({ adapter, transport: { inspectSync: async () => {
      if (device.store.get(key) === candidate) {
        repairedReads++;
        if (mode === 'offline') throw Error('offline');
        if (mode === 'other-key-race') device.store.set('pocket-training-sop-model-v1', '{"newUserInput":true}');
      }
      return bridge.inspectSync();
    } }, vault: localVault, activationAllowed: true, exclusive: work => work(), hasInput: () => mode === 'input', applyMemory(value) {
      memoryCalls++;
      if (mode === 'memory' && memoryCalls === 1) throw Error('render failure');
      if (mode === 'main-race' && memoryCalls === 1) {
        value = { ...value, phoneInputDuringRepair: true };
        device.store.set(key, JSON.stringify(value));
      }
      memory = value;
    }, setTimeout: () => 1, clearTimeout() {} });
    await sync.setUser({ uid: 'A' });
    await assert.rejects(sync.inspectActivation('phone'), /学习数据或交接记录已变化/);
    if (mode === 'other-field') device.store.set(key, JSON.stringify({ ...state, otherLearningProgress: 1 }));
    if (mode === 'other-core') device.store.set('pocket-training-sop-model-v1', '{"different":true}');
    if (mode === 'format') device.store.set(key, original + ' ');
    if (['other-field', 'other-core', 'format'].includes(mode)) {
      await assert.rejects(sync.inspectActivation('phone', confirmation), /学习数据或交接记录已变化/);
    } else {
      const preview = await sync.inspectActivation('phone', confirmation);
      assert.ok(preview.relearningRepair);
      await assert.rejects(sync.activate(preview, { confirmed: true, phoneReceivedConfirmed: true }), /学习数据或交接记录已变化|未提交输入/);
      if (mode === 'journal') device.fail(device.context.PocketDeviceSync.REPAIR_JOURNAL);
      if (mode === 'write') device.fail(key);
      if (mode === 'meta') device.fail(device.context.PocketDeviceSync.META);
      if (mode === 'success') {
        const result = await sync.activate(preview, confirmation); assert.equal(result.initialized, true);
        assert.equal(device.store.get(key), candidate); assert.equal(JSON.stringify(memory), candidate);
        const meta = JSON.parse(device.store.get(device.context.PocketDeviceSync.META));
        const saved = await vault.read(meta.rescueKey);
        assert.equal(saved.kind, 'phone-relearning-repair-v1'); assert.equal(saved.local.rawState, original);
        assert.equal((await device.context.PocketLearningBackup.verify(JSON.stringify(saved.local))).valid, true);
        await assert.rejects(sync.inspectActivation('phone', confirmation), /已有同步基线/);
        assert.ok(repairedReads > 0);
      } else {
        await assert.rejects(sync.activate(preview, confirmation), error => {
          const expected = { quota: /quota/i, 'bad-copy': /副本读回校验失败/, input: /未提交输入/, journal: /quota/i, write: /quota/i, memory: /render failure/, meta: /quota/i, offline: /offline/, 'head-change': /版本变化/, 'other-key-race': /本机状态变化|学习数据或交接记录已变化/, 'main-race': /学习数据或交接记录已变化/ };
          assert.match(error.message, expected[mode], mode); return true;
        });
        if (mode === 'main-race') {
          assert.equal(JSON.parse(device.store.get(key)).phoneInputDuringRepair, true);
          assert.throws(() => device.context.PocketDeviceSync.recoveryReady(), /回退未完成/);
          const reference = device.context.PocketDeviceSync.safetyReference();
          assert.equal((await vault.read(reference)).local.rawState, original);
          const reopened = local(cloud, null, new Map(device.store)); reopened.engine.dispose();
          assert.throws(() => reopened.context.PocketDeviceSync.recoveryReady(), /未完成同步日志/);
          assert.equal(reopened.store.get(key), device.store.get(key));
        } else assert.equal(device.store.get(key), original, mode + ': full original learning state must roll back');
        assert.equal(device.store.has(device.context.PocketDeviceSync.META), false);
        if (memoryCalls > 0 && mode !== 'main-race') assert.equal(JSON.stringify(memory), original);
      }
    }
    for (const [name, raw] of protection) assert.equal(device.store.get(name), raw);
    if (mode === 'other-key-race') assert.equal(device.store.get('pocket-training-sop-model-v1'), '{"newUserInput":true}');
    assert.deepEqual({ commits: cloud.stats.commits, writes: cloud.stats.writes }, cloudBefore);
    device.fail(null); await sync.dispose(); bridge.dispose();
  }
  for (const mode of ['other-field', 'other-core', 'format', 'quota', 'bad-copy', 'input', 'journal', 'write', 'memory', 'meta', 'offline', 'head-change', 'other-key-race', 'main-race', 'success']) await scenario(mode);
  assert.deepEqual([...receiver.store], [...boundStore]);
  receiverTransport.dispose(); transport.dispose();
  console.log('PASS scoped relearning repair: native receive/binding, explicit consent, full verified safety copy, other differences refused, quota/corruption/input/write/render/network/version failures roll back, concurrent other-key input preserved, original markers preserved, repeated activation blocked, cloud writes zero');
})().catch(error => { console.error(error); process.exitCode = 1; });
