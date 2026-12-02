'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(path.join(path.dirname(process.execPath), 'node_modules/playwright'));
const root = path.resolve(__dirname, '..');
const authorityText = process.env.POCKET_ISOLATED_IPAD_BACKUP ? fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP, 'utf8') : null;
const adapterModule = `export async function connectFirebase() {
  return { adapter: new Proxy({}, {get(_, name) {return (...args) => globalThis.__isolatedCloud.adapter[name](...args);}}),
    observe(handler) {globalThis.__isolatedAuth = handler; queueMicrotask(() => handler(null)); return () => {};}};
}`;
async function installCloud(backup) {
  const payload = JSON.stringify(backup), payloadHash = await PocketCloudBackup.sha(payload);
  const head = { ...PocketSyncBootstrap.reference.receivedHead, uid: 'isolated-browser', snapshotId: 'isolated-activation-snapshot', dataHash: await PocketCloudBackup.sha(JSON.stringify(backup.entries.map(entry => [entry.key, entry.content]))) };
  const generation = { uid: head.uid, generation: head.generation, lastRevision: 4, protocolVersion: 3, rulesVerified: true };
  const manifest = { uid: head.uid, generation: head.generation, revision: 4, formatVersion: 1, status: 'complete', chunkCount: 1, bytes: new TextEncoder().encode(payload).length, payloadHash, dataHash: head.dataHash };
  let writes = 0;
  const forbiddenWrite = () => { writes++; throw Error('unexpected isolated cloud write'); };
  const adapter = { head: async () => ({ ...head }), generation: async () => ({ ...generation }), manifest: async () => ({ ...manifest }),
    chunk: async () => ({ uid: head.uid, generation: head.generation, index: 0, content: payload, hash: payloadHash }),
    watchHead: () => () => {}, stage: forbiddenWrite, writeChunk: forbiddenWrite, commit: forbiddenWrite };
  globalThis.__isolatedCloud = { adapter, writes: () => writes, head };
  globalThis.PocketSyncBootstrap = { ...PocketSyncBootstrap, reference: { ...PocketSyncBootstrap.reference, receivedHead: { ...head } } };
  return head;
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const external = [], errors = [];
  await context.addInitScript(() => localStorage.setItem('pocket-device-mode-v1', JSON.stringify({ version: 1, mode: 'cloud-sync', authorized: true })));
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://metaunit-core.github.io' || !url.pathname.startsWith('/Cognivex-Pocket/')) { external.push(url.origin); return route.abort(); }
    if (url.pathname.endsWith('/js/firebase-adapter.js')) return route.fulfill({ body: adapterModule, contentType: 'text/javascript' });
    const file = path.resolve(root, '.' + url.pathname.slice('/Cognivex-Pocket'.length).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { await route.fulfill({ body: fs.readFileSync(file), contentType: ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' })[path.extname(file)] || 'text/plain' }); }
    catch (_) { await route.fulfill({ status: 404, body: '' }); }
  });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto('https://metaunit-core.github.io/Cognivex-Pocket/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof __isolatedAuth === 'function');
    await page.evaluate(() => PocketDataDeletion.clearLocal(localStorage.getItem('cognivex-pocket-state')));
    await page.reload({ waitUntil: 'networkidle' });
    const sources = await page.evaluate(async supplied => {
      const oldCloud = await PocketLearningBackup.create();
      const state = JSON.parse(oldCloud.rawState);
      state.materials = [{ id: 'isolated-material', title: 'isolated test', groups: [{ id: 'isolated-group', runs: [] }] }];
      PocketExternalLinks.migrateMaterialLinks(state);
      PocketHistory.initialize(state);
      const authority = supplied || JSON.stringify(await PocketLearningBackup.createFromEntries(oldCloud.entries.map(entry => ({ key: entry.key, content: entry.key === 'cognivex-pocket-state' ? JSON.stringify(state) : entry.content }))));
      return { authority, oldCloud };
    }, authorityText);
    await page.evaluate(installCloud, JSON.parse(sources.authority));
    const received = await page.evaluate(async ({ authority, oldCloud }) => {
      const head = __isolatedCloud.head, marker = localStorage.getItem('pocket-local-reset-v1');
      if (JSON.parse(marker).uid !== null || JSON.parse(marker).status !== 'complete') throw Error('native reset marker not reproduced');
      const transport = PocketCloudBackup.createEngine({ adapter: __isolatedCloud.adapter, passive: true }); await transport.setUser({ uid: head.uid });
      const controller = PocketSyncBootstrap.create({ uid: head.uid, transport, initialHead: PocketSyncBootstrap.reference.head, receivedHead: head, authorityFileHash: await PocketCloudBackup.sha(authority), activationAllowed: true, uploadOnly: true, receiveAllowed: true, hasInput: () => false, applyMemory: value => PocketSyncMemory.apply(value) });
      const evidence = { authority: 'ipad', confirmed: true, differencesReviewed: true, restoreTestConfirmed: true, offDeviceCopiesConfirmed: true, discardPhoneConfirmed: true, phoneProtectionHandoffConfirmed: true, reviewedSourceChecksums: { cloud: oldCloud.checksum.value } };
      const result = await controller.receive({ policy: 'ipad-authority-v1', ipad: authority, cloud: oldCloud }, evidence, head);
      const summary = await PocketLearningBackup.verify(JSON.stringify(result.backup));
      transport.dispose();
      return { bound: result.protectionBound, originalMarker: marker, counts: { materials: summary.materials, groups: summary.groups, runs: summary.runs } };
    }, sources);
    assert.equal(received.bound, true);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(installCloud, JSON.parse(sources.authority));
    await page.evaluate(async () => { await __isolatedAuth({ uid: __isolatedCloud.head.uid }); PocketNavigation.remember({ page: 'home', scrollY: 23 }); });
    for (const selector of ['#pocket-settings > summary', '#backup-advanced > summary', '#device-sync-settings > summary', '#sync-initialization-wizard > summary']) await page.locator(selector).click();
    await page.locator('#sync-wizard-role').selectOption('phone');
    assert.equal(await page.locator('#sync-wizard-enable').isEnabled(), true);
    page.on('dialog', dialog => dialog.accept());
    const before = await page.evaluate(() => Object.fromEntries(PocketDeviceSync.KEYS.map(key => [key, localStorage.getItem(key)])));
    await page.evaluate(() => {
      const state = PocketStorage.loadState();
      const changed = PocketStorage.updateState(state, next => { next.syncActivationProbe = 'private-probe-value-never-print'; });
      PocketSyncMemory.apply(changed);
    });
    const changedState = await page.evaluate(() => localStorage.getItem('cognivex-pocket-state'));
    await page.locator('#sync-wizard-enable').click();
    await page.waitForFunction(() => !document.getElementById('sync-wizard-enable').disabled);
    const blocked = await page.locator('#sync-wizard-result').textContent();
    assert.match(blocked, /cognivex-pocket-state：本机与云端原文不同/);
    assert.match(blocked, /syncActivationProbe/);
    assert.equal(blocked.includes('private-probe-value-never-print'), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('cognivex-pocket-state')), changedState);
    assert.equal(await page.evaluate(() => localStorage.getItem('pocket-device-sync-v1')), null);
    assert.equal(await page.evaluate(() => __isolatedCloud.writes()), 0);
    await page.evaluate(original => { localStorage.setItem('cognivex-pocket-state', original); PocketSyncMemory.apply(JSON.parse(original)); }, before['cognivex-pocket-state']);
    await page.locator('#sync-wizard-enable').click();
    await page.waitForFunction(() => !document.getElementById('sync-wizard-enable').disabled);
    const firstResult = await page.locator('#sync-wizard-result').textContent();
    assert.match(firstResult, /本机同步基线已通过检查/, firstResult);
    const result = await page.evaluate(() => ({ core: Object.fromEntries(PocketDeviceSync.KEYS.map(key => [key, localStorage.getItem(key)])), marker: localStorage.getItem('pocket-local-reset-v1'), handedOff: PocketCloudBackup.resetHandoffComplete(), initialized: !!localStorage.getItem('pocket-device-sync-v1'), writes: __isolatedCloud.writes(), overflow: document.documentElement.scrollWidth > innerWidth }));
    assert.deepEqual(result.core, before); assert.equal(result.marker, received.originalMarker); assert.equal(result.handedOff, true); assert.equal(result.initialized, true); assert.equal(result.writes, 0); assert.equal(result.overflow, false);
    assert.deepEqual(errors, []); assert.deepEqual(external, []);
    console.log('PASS actual app native reset -> receive -> IndexedDB binding -> reload -> navigation -> stop real learning differences -> actual Auth/UI activation:', JSON.stringify({ ...received.counts, coreUnchanged: true, markerPreserved: true, cloudWrites: 0, externalRequests: 0 }));
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
