'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function setup() {
  const nodes = new Map(), events = new Map(), values = new Map();
  const listen = (name, handler) => events.set(name, [...(events.get(name) || []), handler]);
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, { value: '', checked: false, disabled: false, files: [], textContent: '', events: {},
      addEventListener(name, handler) { this.events[name] = handler; }, setAttribute() {}, replaceChildren() {} });
    return nodes.get(id);
  };
  node('sync-wizard-role').value = 'phone';
  let authObserver, authUser = null, manualCalls = 0;
  const context = vm.createContext({ console, setTimeout, clearTimeout, URL, Blob,
    document: { getElementById: node, querySelectorAll: () => [], addEventListener: listen },
    addEventListener: listen, confirm: () => true,
    PocketEnvironment: { mode: 'cloud-sync', firebaseAllowed: true, requireStorage: () => ({ getItem: key => values.get(key) ?? null }), assertFirebaseAllowed() {} },
    PocketCloudBackup: { createEngine(options) { let currentUser = null; return {
      view: () => ({ user: currentUser }),
      async setUser(user) { currentUser = user; options.onChange({ user }); }, dispose() {}
    }; } },
    PocketDeviceSync: { PRODUCTION_ENABLED: true, create(options) { return {
      async setUser(user) { if (!user) options.onChange({ status: '云端同步尚未初始化' }); },
      inspectActivation: async role => ({ role }),
      async activate(preview, evidence) { assert.equal(evidence.confirmed, true); manualCalls++; return { initialized: true }; },
      request() {}, async dispose() {}
    }; } },
    connectFirebase: async () => ({ adapter: {}, observe(handler) {
      authObserver = handler;
      // Firebase emits the current Auth state for every new subscription.
      setImmediate(() => { if (authObserver === handler) void handler(authUser); });
      return () => { if (authObserver === handler) authObserver = null; };
    } })
  });
  context.window = context;
  context.PocketDeviceSyncUI = { setAccountState() {}, setDataState() {}, render() { context.PocketSyncWizard?.refresh(); } };
  vm.runInContext(fs.readFileSync('js/sync-bootstrap.js', 'utf8'), context);
  vm.runInContext(fs.readFileSync('js/sync-wizard.js', 'utf8'), context);
  vm.runInContext(fs.readFileSync('js/firebase-ui.js', 'utf8').replace(/^import[^\n]+\n/gm, ''), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof authObserver, 'function', node('firebase-backup-status').textContent);
  return { context, node, fire: name => events.get(name).forEach(handler => handler()), values, calls: () => manualCalls,
    async restore(user) {
      authUser = user;
      await authObserver(user);
      await new Promise(resolve => setImmediate(resolve));
    } };
}

(async () => {
  const device = await setup();
  assert.equal(device.node('sync-wizard-enable').disabled, true);
  await device.restore({ uid: 'isolated-auth-user' });
  assert.equal(device.node('sync-wizard-enable').disabled, false, 'restored Auth must refresh the wizard without a sync timer, file selection, or manual diagnostics');
  assert.equal(device.calls(), 0);
  assert.equal(device.values.size, 0);
  assert.match(device.node('sync-wizard-account').textContent, /isolated-auth-user/);
  assert.match(device.node('sync-wizard-enable-status').textContent, /无需重新选择 JSON/);
  for (const id of ['sync-backup-ipad', 'sync-backup-phone', 'sync-backup-cloud', 'sync-wizard-receipt']) assert.equal(device.node(id).files.length, 0);
  assert.equal(device.node('sync-wizard-copies').checked, false);
  assert.equal(device.node('sync-wizard-reviewed').checked, false);
  device.context.PocketDeviceSync.PRODUCTION_ENABLED = false;
  device.context.PocketSyncWizard.refresh();
  assert.equal(device.node('sync-wizard-enable').disabled, true);
  assert.match(device.node('sync-wizard-enable-status').textContent, /开关未开放|版本不一致/);
  device.context.PocketDeviceSync.PRODUCTION_ENABLED = true;
  device.context.PocketEnvironment.mode = 'local-only';
  device.fire('pageshow');
  assert.equal(device.node('sync-wizard-enable').disabled, true);
  assert.match(device.node('sync-wizard-enable-status').textContent, /独立本地模式/);
  device.context.PocketEnvironment.mode = 'cloud-sync';
  device.fire('visibilitychange');
  assert.equal(device.node('sync-wizard-enable').disabled, false);
  const bootstrap = device.context.PocketSyncBootstrap;
  device.context.PocketSyncBootstrap = undefined;
  device.context.PocketSyncWizard.refresh();
  assert.equal(device.node('sync-wizard-enable').disabled, true);
  assert.match(device.node('sync-wizard-enable-status').textContent, /组件尚未就绪/);
  device.context.PocketSyncBootstrap = bootstrap;
  device.node('sync-initialization-wizard').events.toggle();
  assert.equal(device.node('sync-wizard-enable').disabled, false);
  await device.restore(null);
  assert.equal(device.node('sync-wizard-enable').disabled, true, 'logout must immediately revoke the button');
  assert.match(device.node('sync-wizard-enable-status').textContent, /账号尚未就绪/);
  await device.restore({ uid: 'isolated-auth-user' });
  assert.equal(device.node('sync-wizard-enable').disabled, false);
  device.context.confirm = () => false;
  await device.node('sync-wizard-enable').events.click();
  assert.equal(device.calls(), 0, 'cancelling must not activate');
  device.context.confirm = () => true;
  const activation = device.node('sync-wizard-enable').events.click();
  assert.equal(device.node('sync-wizard-enable').disabled, true);
  assert.match(device.node('sync-wizard-enable-status').textContent, /正在处理当前操作/);
  await activation;
  assert.equal(device.node('sync-wizard-enable').disabled, false);
  assert.equal(device.calls(), 1, 'activation still requires the existing manually confirmed backend action');
  assert.equal(device.values.size, 0);
  console.log('PASS actual Firebase renderer/Auth observer restores the enable state without sync timers, JSON files, checkboxes, data writes, or automatic activation.');
})().catch(error => { console.error(error); process.exitCode = 1; });
