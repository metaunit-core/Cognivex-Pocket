'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { local, bind, initial } = require('./helpers/pocket-cloud-fixture.cjs');
const { fenced } = require('./helpers/pocket-generation-fixture.cjs');
const makeVault = require('./helpers/sync-vault.cjs');
const keys = ['cognivex-pocket-state', 'pocket-listening-start-v1', 'pocket-training-sop-model-v1'];
function validators(device) {
  device.context.document = { getElementById: () => null };
  for (const name of ['grouping', 'video-learning', 'review-ui']) vm.runInContext(fs.readFileSync('js/' + name + '.js', 'utf8'), device.context);
}
(async () => {
  const cloud = fenced(); cloud.rotate('isolated-receive-generation');
  const ipad = local(cloud);
  if (process.env.POCKET_ISOLATED_IPAD_BACKUP) {
    const empty = initial(); empty.materials = []; empty.currentSession = null;
    ipad.store.set(keys[0], JSON.stringify(empty)); ipad.store.delete(keys[2]);
  }
  await bind(ipad);
  validators(ipad);
  const head = cloud.heads.get('A'); head.revision = 3;
  cloud.cycles.get('A').lastRevision = 3; cloud.cycles.get('A').protocolVersion = 3;
  cloud.manifests.get('A/' + head.snapshotId).revision = 3;
  const oldCloud = (await ipad.engine.inspectSync()).snapshot.backup; ipad.engine.dispose();
  if (process.env.POCKET_ISOLATED_IPAD_BACKUP) {
    const backup = JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP, 'utf8'));
    assert.equal((await ipad.context.PocketLearningBackup.verify(JSON.stringify(backup))).valid, true);
    for (const entry of backup.entries) if (keys.includes(entry.key)) entry.content === null ? ipad.store.delete(entry.key) : ipad.store.set(entry.key, entry.content);
  } else ipad.store.set(keys[1], JSON.stringify({ preserved: 'iPad listening data' }));
  const authority = await ipad.context.PocketLearningBackup.create();
  const authorityFileHash = await ipad.context.PocketCloudBackup.sha(JSON.stringify(authority));
  const transport = ipad.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await transport.setUser({ uid: 'A' });
  vm.runInContext(fs.readFileSync('js/sync-bootstrap.js', 'utf8'), ipad.context);
  const options = { uid: 'A', activationAllowed: true, uploadOnly: true, receiveAllowed: true, initialHead: { ...head }, authorityFileHash, exclusive: work => work(), hasInput: () => false };
  const backups = { policy: 'ipad-authority-v1', ipad: authority, cloud: oldCloud };
  const evidence = { authority: 'ipad', confirmed: true, differencesReviewed: true, restoreTestConfirmed: true, offDeviceCopiesConfirmed: true, discardPhoneConfirmed: true, reviewedSourceChecksums: { cloud: oldCloud.checksum.value } };
  const ipadVault = makeVault();
  const uploader = ipad.context.PocketSyncBootstrap.create({ ...options, transport, vault: ipadVault });
  await uploader.prepareUpload(backups, evidence); const uploaded = await uploader.upload();
  assert.equal(uploaded.head.revision, 4);
  const ipadAfterUpload = JSON.stringify([...ipad.store]);
  const commits = cloud.stats.commits;
  const writes = cloud.stats.writes;
  async function phone(mode) {
    let device;
    if (mode?.startsWith('nativeReset')) {
      const generator = local(cloud); generator.engine.dispose();
      await generator.context.PocketDataDeletion.clearLocal(generator.store.get(keys[0]));
      const marker = JSON.parse(generator.store.get('pocket-local-reset-v1'));
      assert.equal(marker.uid, null); assert.equal(marker.status, 'complete'); assert.equal(marker.waitingCloudDeletion, true);
      assert.equal(marker.uid === undefined || (typeof marker.uid === 'string' && marker.uid === 'A'), false);
      device = local(cloud, null, generator.store);
      const old = initial(); let groupIndex = 0;
      old.materials = [4, 5].map((count, materialIndex) => ({ id: 'phone-' + materialIndex, groups: Array.from({ length: count }, () => { const index = groupIndex++; return { id: 'phone-group-' + index, runs: Array.from({ length: index < 4 ? 5 : 4 }, (_, runIndex) => ({ startedAt: runIndex + 1, completedAt: runIndex + 2 })) }; }), materialReviewHistory: [] }));
      device.context.PocketStorage.saveState(old);
    } else device = local(cloud);
    device.engine.dispose();
    validators(device);
    device.store.set(keys[1], 'old-phone-listening'); device.store.set('pocket-last-view-v1', '{"page":"home"}');
    vm.runInContext(fs.readFileSync('js/sync-bootstrap.js', 'utf8'), device.context);
    const engine = device.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await engine.setUser({ uid: 'A' });
    if (['reset', 'both', 'unfinished', 'wrongUid', 'malformed', 'tamper', 'offlineProtected', 'quotaProtected', 'memoryProtected', 'finalJournal', 'bindingNetwork', 'bindingControl', 'bindingReceipt'].includes(mode)) device.store.set('pocket-local-reset-v1', mode === 'malformed' ? '{invalid' : JSON.stringify({ version: 1, status: mode === 'unfinished' ? 'clearing' : 'complete', uid: mode === 'wrongUid' ? 'other' : 'A', completedAt: 1234 }));
    if (['restore', 'both'].includes(mode)) device.store.set('pocket-offline-restore-pause-v1', JSON.stringify({ version: 1, status: 'complete' }));
    if (mode === 'activeRestore') device.store.set('pocket-cloud-restore-journal-v1', JSON.stringify({ version: 1, status: 'complete' }));
    if (mode && !mode.startsWith('nativeReset')) device.store.set('pocket-cloud-control-v1', JSON.stringify({ version: 1, owner: 'A', bound: false, dirty: true, pause: 'preserved phone protection' }));
    const protectionBefore = JSON.stringify([...device.store].filter(([key]) => !keys.includes(key)));
    const vault = makeVault(), original = keys.map(key => device.store.get(key) ?? null);
    let memoryFailure = ['memory', 'memoryProtected'].includes(mode), reads = 0;
    const inspectSync = async () => {
      reads++;
      if (['offline', 'offlineProtected'].includes(mode) && reads === 3) throw Error('network interrupted');
      if (mode === 'tamper' && reads === 2) device.store.set('pocket-local-reset-v1', JSON.stringify({ version: 1, status: 'clearing' }));
      const result = await engine.inspectSync();
      if (mode === 'finalJournal' && reads === 3) device.fail(device.context.PocketSyncBootstrap.JOURNAL);
      if (mode === 'conflict' && reads === 3) result.head = { ...result.head, revision: 5 };
      return result;
    };
    const completeResetHandoff = async (...args) => {
      if (['bindingNetwork', 'nativeResetNetwork'].includes(mode)) cloud.stats.fail = true;
      if (mode === 'bindingControl') device.fail('pocket-cloud-control-v1');
      if (['bindingReceipt', 'nativeResetReceipt'].includes(mode)) device.fail('pocket-reset-handoff-v1');
      try { return await engine.completeResetHandoff(...args); } finally { cloud.stats.fail = false; }
    };
    const controller = device.context.PocketSyncBootstrap.create({ ...options, transport: { inspectSync, completeResetHandoff }, vault, applyMemory: () => { if (memoryFailure) { memoryFailure = false; throw Error('memory failure'); } } });
    if (['quota', 'quotaProtected'].includes(mode)) vault.fail(true);
    return { ...device, controller, vault, original, protectionBefore };
  }
  const success = await phone(); const received = await success.controller.receive(backups, evidence, uploaded.head);
  for (const key of keys) assert.equal(success.store.get(key) ?? null, authority.entries.find(entry => entry.key === key).content);
  assert.equal(success.store.get('pocket-last-view-v1'), '{"page":"home"}');
  const saved = await success.vault.read(success.controller.status().safety);
  assert.equal(saved.local.entries.find(entry => entry.key === keys[1]).content, 'old-phone-listening');
  assert.equal((await success.context.PocketLearningBackup.verify(JSON.stringify(received.backup))).valid, true);
  assert.equal(success.store.has('pocket-device-sync-v1'), false);
  await assert.rejects(success.controller.receive(backups, evidence, uploaded.head), /重复接收/);
  for (const mode of ['quota', 'memory', 'offline', 'conflict']) {
    const device = await phone(mode);
    await assert.rejects(device.controller.receive(backups, evidence, uploaded.head));
    assert.deepEqual(keys.map(key => device.store.get(key) ?? null), device.original);
  }
  const wrong = await phone(); await assert.rejects(wrong.controller.receive(backups, evidence, { ...uploaded.head, revision: 3 }));
  assert.deepEqual(keys.map(key => wrong.store.get(key) ?? null), wrong.original);
  assert.equal(cloud.stats.commits, commits, 'phone reception never writes cloud');
  const consent = { ...evidence, phoneProtectionHandoffConfirmed: true };
  for (const patch of [{ uid: 'other' }, { uid: '' }, { uid: 0 }, { version: '1' }, { phase: 'restoring' }, { status: 'clearing' }, { failed: true }]) {
    const device = await phone('reset');
    device.store.set('pocket-local-reset-v1', JSON.stringify({ version: 1, status: 'complete', uid: null, ...patch }));
    const record = device.context.PocketSyncBootstrap.inspectPhoneProtection('A').records[0];
    assert.equal(record.historical, false); assert.ok(record.reasons.length);
    await assert.rejects(device.controller.receive(backups, consent, uploaded.head), /手机保护诊断/);
    assert.deepEqual(keys.map(key => device.store.get(key) ?? null), device.original);
  }
  let nativeReceiver;
  for (const mode of ['reset', 'restore', 'both', 'nativeReset']) {
    const device = await phone(mode);
    await assert.rejects(device.controller.receive(backups, evidence, uploaded.head), /需要明确确认/);
    assert.equal(device.vault.records.size, 0);
    const result = await device.controller.receive(backups, consent, uploaded.head);
    assert.equal(result.approval.phoneVerified, true);
    for (const key of keys) assert.equal(device.store.get(key) ?? null, authority.entries.find(entry => entry.key === key).content);
    const journal = device.controller.status(), saved = await device.vault.read(journal.safety);
    assert.equal(journal.phase, 'received'); assert.ok(journal.phoneProtectionHandoff.length);
    const control = JSON.parse(device.store.get('pocket-cloud-control-v1'));
    assert.equal(control.bound, true); assert.equal(control.pause, ''); assert.equal(control.revision, 4);
    assert.equal(device.context.PocketCloudBackup.resetHandoffComplete(), true);
    for (const [key, content] of Object.entries(saved.phoneHandoff.markers)) if (key !== 'pocket-reset-handoff-v1') assert.equal(device.store.get(key) ?? null, content);
    const stableKeys = entries => JSON.stringify(entries.filter(([key]) => !keys.includes(key) && ![device.context.PocketSyncBootstrap.JOURNAL, 'pocket-cloud-control-v1', 'pocket-reset-handoff-v1'].includes(key)));
    assert.equal(stableKeys([...device.store]), stableKeys(JSON.parse(device.protectionBefore)));
    if (mode === 'nativeReset') {
      nativeReceiver = device;
      const old = await device.context.PocketLearningBackup.verify(JSON.stringify(saved.local));
      assert.equal(old.materials, 2); assert.equal(old.groups, 9); assert.equal(old.runs, 40);
      assert.equal(JSON.parse(saved.phoneHandoff.markers['pocket-local-reset-v1']).uid, null);
      assert.equal(JSON.parse(saved.phoneHandoff.originalControl).pause, device.context.PocketCloudBackup.RESET_STATUS);
    }
    await assert.rejects(device.controller.receive(backups, consent, uploaded.head), /重复接收/);
    await assert.rejects(device.controller.verifyUpload(), /没有可只读核查|保持暂停/);
    assert.equal(device.store.has('pocket-device-sync-v1'), false);
  }
  for (const mode of ['unfinished', 'wrongUid', 'malformed', 'activeRestore', 'tamper', 'offlineProtected', 'quotaProtected', 'memoryProtected', 'finalJournal', 'bindingNetwork', 'bindingControl', 'bindingReceipt', 'nativeResetNetwork', 'nativeResetReceipt']) {
    const device = await phone(mode);
    await assert.rejects(device.controller.receive(backups, consent, uploaded.head));
    assert.deepEqual(keys.map(key => device.store.get(key) ?? null), device.original);
    if (mode !== 'tamper') for (const [key, content] of JSON.parse(device.protectionBefore)) assert.equal(device.store.get(key), content);
    if (mode === 'finalJournal') { assert.equal(device.context.PocketCloudBackup.resetHandoffComplete(), false); assert.equal(device.controller.status().phase, 'uncertain'); }
  }
  assert.equal(cloud.stats.writes, writes, 'protection handoff never writes any cloud chunks');
  assert.equal(cloud.stats.commits, commits);
  assert.equal(JSON.stringify([...ipad.store]), ipadAfterUpload);
  for (const key of keys) assert.equal(ipad.store.get(key) ?? null, authority.entries.find(entry => entry.key === key).content);
  const report = await success.context.PocketLearningBackup.verify(JSON.stringify(received.backup));
  console.log('PASS controlled phone reception:', JSON.stringify({ materials: report.materials, groups: report.groups, runs: report.runs, threeKeysExact: true, cloudWrites: 0, safetyCopy: true, rollback: ['quota', 'memory', 'offline'], automaticSync: false }));
  if (process.env.POCKET_TEST_AUTO_CONTINUATION === '1') {
    cloud.adapter.watchHead = () => () => {};
    const clients = [];
    for (const [device, role, vault] of [[ipad, 'ipad', ipadVault], [nativeReceiver, 'phone', nativeReceiver.vault]]) {
      vm.runInContext(fs.readFileSync('js/device-sync.js', 'utf8'), device.context);
      device.context.PocketSyncBootstrap = { ...device.context.PocketSyncBootstrap, reference: { ...device.context.PocketSyncBootstrap.reference, receivedHead: uploaded.head } };
      const bridge = device.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true });
      await bridge.setUser({ uid: 'A' });
      let memory;
      const sync = device.context.PocketDeviceSync.create({ transport: bridge, adapter: cloud.adapter, activationAllowed: true, vault, exclusive: work => work(), hasInput: () => false, applyMemory: value => { memory = value; }, setTimeout: () => 1, clearTimeout() {} });
      await sync.setUser({ uid: 'A' });
      await sync.retry();
      assert.equal(device.store.has('pocket-device-sync-v1'), false);
      assert.equal(cloud.stats.commits, commits, 'release availability cannot activate or upload without manual confirmation');
      const preview = await sync.inspectActivation(role);
      const before = keys.map(key => device.store.get(key));
      const reference = device.context.PocketSyncBootstrap.reference;
      device.context.PocketSyncBootstrap = { ...device.context.PocketSyncBootstrap, reference: { ...reference, receivedHead: { ...uploaded.head, snapshotId: 'unexpected-snapshot' } } };
      await assert.rejects(sync.inspectActivation(role), /revision 4 交接记录不一致/);
      device.context.PocketSyncBootstrap = { ...device.context.PocketSyncBootstrap, reference };
      await assert.rejects(sync.activate(preview, { confirmed: true }), /明确确认/);
      const stableOperation = device.store.get('pocket-sync-bootstrap-v1');
      const interrupted = JSON.parse(stableOperation); interrupted.phase = 'uncertain';
      device.store.set('pocket-sync-bootstrap-v1', JSON.stringify(interrupted));
      await assert.rejects(sync.inspectActivation(role), /缺少本机已完成/);
      device.store.set('pocket-sync-bootstrap-v1', stableOperation);
      const savedModel = device.store.get(keys[2]);
      device.store.set(keys[2], JSON.stringify({ changedBeforeEnable: true, privateAnswer: 'must-not-appear-in-activation-report' }));
      await assert.rejects(sync.inspectActivation(role), error => {
        assert.match(error.message, /学习数据或交接记录已变化/);
        const item = error.activationReport.coreKeys.find(entry => entry.key === keys[2]);
        assert.equal(item.localEqualsCloud, false); assert.equal(item.cloudEqualsAuthority, true);
        assert.ok(item.localCloudFields.length); assert.match(item.hashes.local, /^[a-f0-9]{64}$/);
        assert.equal(JSON.stringify(error.activationReport).includes('must-not-appear-in-activation-report'), false);
        return true;
      });
      savedModel === undefined ? device.store.delete(keys[2]) : device.store.set(keys[2], savedModel);
      for (const changedKey of [keys[0], keys[1]]) {
        const original = device.store.get(changedKey);
        device.store.set(changedKey, changedKey === keys[0] ? original + ' ' : JSON.stringify({ changedListening: true }));
        await assert.rejects(sync.inspectActivation(role), error => {
          const item = error.activationReport.coreKeys.find(entry => entry.key === changedKey);
          assert.equal(item.localEqualsCloud, false);
          if (changedKey === keys[0]) assert.match(item.localCloudFields[0], /序列化不同/);
          return true;
        });
        original === undefined ? device.store.delete(changedKey) : device.store.set(changedKey, original);
      }
      const badAuthority = JSON.parse(stableOperation); badAuthority.authorityHash = '0'.repeat(64);
      device.store.set('pocket-sync-bootstrap-v1', JSON.stringify(badAuthority));
      await assert.rejects(sync.inspectActivation(role), error => error.activationReport.handoff.authorityHashMatches === false && error.activationReport.coreKeys.every(entry => entry.localEqualsCloud && entry.localEqualsAuthority));
      const badReceipt = JSON.parse(stableOperation); badReceipt.uploadedHead.dataHash = '0'.repeat(64);
      device.store.set('pocket-sync-bootstrap-v1', JSON.stringify(badReceipt));
      await assert.rejects(sync.inspectActivation(role), error => {
        if (role === 'phone') assert.match(error.message, /保护状态|历史交接凭据/);
        else assert.ok(error.activationReport.cloud.receiptDifferences.includes('dataHash'));
        return true;
      });
      device.store.set('pocket-sync-bootstrap-v1', stableOperation);
      const originalRead = vault.read;
      vault.read = async reference => {
        const saved = await originalRead(reference);
        device.store.set('pocket-sync-bootstrap-v1', JSON.stringify({ ...JSON.parse(stableOperation), isolatedConcurrentChange: true }));
        return saved;
      };
      await assert.rejects(sync.inspectActivation(role), error => error.activationReport.handoff.operationUnchanged === false);
      vault.read = originalRead;
      device.store.set('pocket-sync-bootstrap-v1', stableOperation);
      await assert.rejects(sync.activate({ ...preview, token: -1 }, { confirmed: true, phoneReceivedConfirmed: true }), /确认期间本机状态变化.*token/);
      vault.fail(true);
      await assert.rejects(sync.activate(preview, { confirmed: true, phoneReceivedConfirmed: true }), /quota/);
      vault.fail(false);
      assert.equal(device.store.has('pocket-device-sync-v1'), false);
      assert.deepEqual(keys.map(key => device.store.get(key)), before);
      const activated = await sync.activate(preview, { confirmed: true, phoneReceivedConfirmed: true });
      assert.equal(activated.initialized, true);
      assert.deepEqual(keys.map(key => device.store.get(key)), before);
      await assert.rejects(sync.inspectActivation(role), /已有同步基线/);
      clients.push({ device, sync, bridge, memory: () => memory });
    }
    assert.equal(cloud.stats.commits, commits, 'activation never writes cloud or repeats initialization');
    const [tablet, handset] = clients;
    const originalMarker = handset.device.store.get('pocket-local-reset-v1');
    tablet.device.store.set(keys[1], JSON.stringify({ continuation: 'tablet' }));
    await tablet.sync.retry(); await handset.sync.retry();
    assert.equal(handset.device.store.get(keys[1]), tablet.device.store.get(keys[1]));
    assert.match(handset.sync.view().status, /已同步/);
    handset.device.store.set(keys[2], JSON.stringify({ continuation: 'phone' }));
    await handset.sync.retry(); await tablet.sync.retry();
    assert.equal(tablet.device.store.get(keys[2]), handset.device.store.get(keys[2]));
    assert.match(tablet.sync.view().status, /已同步/);
    assert.equal(handset.device.store.get('pocket-local-reset-v1'), originalMarker);
    assert.equal(handset.device.context.PocketCloudBackup.resetHandoffComplete(), true);
    handset.device.store.set('pocket-local-reset-v1', JSON.stringify({ version: 1, status: 'clearing', uid: null }));
    const beforeBlocked = cloud.stats.commits;
    await handset.sync.retry(); assert.match(handset.sync.view().reason, /保护状态|清空未完成/);
    assert.equal(cloud.stats.commits, beforeBlocked);
    for (const client of clients) { await client.sync.dispose(); client.bridge.dispose(); }
    console.log('PASS completed native null-UID phone handoff -> no-file activation -> bidirectional three-key sync; original marker preserved; new reset blocked.');
  }
  transport.dispose();
})().catch(error => { console.error(error); process.exitCode = 1; });
