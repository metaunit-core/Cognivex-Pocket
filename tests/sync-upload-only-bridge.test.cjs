'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { local, remote } = require('./helpers/pocket-cloud-fixture.cjs');
(async () => {
  const device = local(remote()); device.engine.dispose();
  vm.runInContext(fs.readFileSync('js/sync-bootstrap.js', 'utf8'), device.context);
  const text = fs.readFileSync('js/firebase-ui.js', 'utf8');
  const body = text.match(/async bootstrap\(action, payload\) \{([\s\S]*?)\n  \},\n  async setMode/)[1];
  let connections = 0;
  device.context.connect = async () => { connections++; throw Error('isolated connect boundary'); };
  vm.runInContext('let bootstrapBusy = false; globalThis.bridge = async function(action, payload) {' + body + '\n};', device.context);
  for (const [action, role] of [['receive', 'ipad'], ['upload', 'phone'], ['recheck', 'phone']]) {
    await assert.rejects(device.context.bridge(action, { role }), /仅开放 iPad/);
  }
  assert.equal(connections, 0);
  await assert.rejects(device.context.bridge('upload', { role: 'ipad' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('recheck', { role: 'ipad' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('receive', { role: 'phone' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('enable', { role: 'ipad' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('enable', { role: 'phone' }), /isolated connect boundary/);
  assert.equal(connections, 5);
  assert.equal(device.context.PocketDeviceSync.PRODUCTION_ENABLED, true);
  assert.equal(device.context.PocketSyncBootstrap.PRODUCTION_ENABLED, true);
  let activated = 0;
  device.context.PocketSyncBootstrap = { ...device.context.PocketSyncBootstrap, permits: action => action === 'enable' };
  device.context.connect = async () => {};
  device.context.authEpoch = 0;
  device.context.engine = { view: () => ({ user: { uid: 'A' } }) };
  device.context.deviceSync = {
    inspectActivation: async role => { assert.equal(role, 'phone'); return { role }; },
    activate: async (preview, evidence) => { assert.equal(preview.role, 'phone'); assert.equal(evidence.phoneReceivedConfirmed, true); activated++; return { initialized: true }; }
  };
  await assert.rejects(device.context.bridge('enable', { role: 'phone', expectedUid: 'wrong-account' }), /UID/);
  const result = await device.context.bridge('enable', { role: 'phone', expectedUid: 'A', evidence: { confirmed: true, phoneReceivedConfirmed: true } });
  assert.equal(result.initialized, true); assert.equal(activated, 1);
  console.log('PASS actual Firebase UI bridge: explicit iPad upload/recheck and phone receive allowed; all automatic activation and phone upload/recheck rejected before connection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
