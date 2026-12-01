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
  const uploader = ipad.context.PocketSyncBootstrap.create({ ...options, transport, vault: makeVault() });
  await uploader.prepareUpload(backups, evidence); const uploaded = await uploader.upload();
  assert.equal(uploaded.head.revision, 4);
  const ipadAfterUpload = JSON.stringify([...ipad.store]);
  const commits = cloud.stats.commits;
  async function phone(mode) {
    const device = local(cloud); device.engine.dispose();
    validators(device);
    device.store.set(keys[1], 'old-phone-listening'); device.store.set('pocket-last-view-v1', '{"page":"home"}');
    vm.runInContext(fs.readFileSync('js/sync-bootstrap.js', 'utf8'), device.context);
    const engine = device.context.PocketCloudBackup.createEngine({ adapter: cloud.adapter, passive: true }); await engine.setUser({ uid: 'A' });
    const vault = makeVault(), original = keys.map(key => device.store.get(key) ?? null);
    let memoryFailure = mode === 'memory', reads = 0;
    const inspectSync = async () => {
      reads++;
      if (mode === 'offline' && reads === 3) throw Error('network interrupted');
      const result = await engine.inspectSync();
      if (mode === 'conflict' && reads === 3) result.head = { ...result.head, revision: 5 };
      return result;
    };
    const controller = device.context.PocketSyncBootstrap.create({ ...options, transport: { inspectSync }, vault, applyMemory: () => { if (memoryFailure) { memoryFailure = false; throw Error('memory failure'); } } });
    if (mode === 'quota') vault.fail(true);
    return { ...device, controller, vault, original };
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
  assert.equal(JSON.stringify([...ipad.store]), ipadAfterUpload);
  for (const key of keys) assert.equal(ipad.store.get(key) ?? null, authority.entries.find(entry => entry.key === key).content);
  const report = await success.context.PocketLearningBackup.verify(JSON.stringify(received.backup));
  console.log('PASS controlled phone reception:', JSON.stringify({ materials: report.materials, groups: report.groups, runs: report.runs, threeKeysExact: true, cloudWrites: 0, safetyCopy: true, rollback: ['quota', 'memory', 'offline'], automaticSync: false }));
  transport.dispose();
})().catch(error => { console.error(error); process.exitCode = 1; });
