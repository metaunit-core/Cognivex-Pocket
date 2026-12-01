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
  for (const [action, role] of [['receive', 'ipad'], ['enable', 'ipad'], ['enable', 'phone'], ['upload', 'phone'], ['recheck', 'phone']]) {
    await assert.rejects(device.context.bridge(action, { role }), /仅开放 iPad/);
  }
  assert.equal(connections, 0);
  await assert.rejects(device.context.bridge('upload', { role: 'ipad' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('recheck', { role: 'ipad' }), /isolated connect boundary/);
  await assert.rejects(device.context.bridge('receive', { role: 'phone' }), /isolated connect boundary/);
  assert.equal(connections, 3);
  assert.equal(device.context.PocketDeviceSync.PRODUCTION_ENABLED, false);
  assert.equal(device.context.PocketSyncBootstrap.PRODUCTION_ENABLED, false);
  console.log('PASS actual Firebase UI bridge: explicit iPad upload/recheck and phone receive allowed; all automatic activation and phone upload/recheck rejected before connection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
