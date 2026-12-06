'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), { createHash } = require('node:crypto');
const playwright = require(path.join(path.dirname(process.execPath), 'node_modules/playwright'));
const root = path.resolve(__dirname, '..'), url = 'https://metaunit-core.github.io/Cognivex-Pocket/';
const files = process.argv.slice(2);
if (!files.length) { console.log('SKIP transaction evidence browser: supply isolated phone/cloud backup paths.'); process.exit(0); }
const originalFiles = files.map(file => fs.readFileSync(file));
const [phone, target] = originalFiles.map(bytes => JSON.parse(bytes));
const sha = text => createHash('sha256').update(text).digest('hex');
(async () => {
  const browser = await playwright.chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  let external = 0;
  await context.route('**/*', async route => {
    const requested = new URL(route.request().url());
    if (requested.origin !== new URL(url).origin) { external++; return route.abort(); }
    const file = path.resolve(root, requested.pathname.replace('/Cognivex-Pocket/', '').replace(/^$/, 'index.html'));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { return route.fulfill({ body: fs.readFileSync(file), contentType: ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream' }); }
    catch (_) { return route.fulfill({ status: 404, body: '' }); }
  });
  try {
    const page = await context.newPage(); await page.goto(url, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('#export-sync-transaction-evidence').getAttribute('hidden'), null);
    await page.evaluate(async () => {
      const button = document.getElementById('export-sync-transaction-evidence');
      button.click();
      if (document.getElementById('sync-transaction-evidence-status').textContent !== '未检测到相关未完成同步事务日志') throw Error('Missing no-journal explanation');
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function () { throw new DOMException('blocked', 'SecurityError'); };
      try {
        button.click();
        if (!document.getElementById('sync-transaction-evidence-status').textContent.includes('SecurityError')) throw Error('Missing storage failure reason');
      } finally { Storage.prototype.getItem = get; }
    });
    await page.evaluate(async ({ phone, target }) => {
      const store = PocketEnvironment.requireStorage();
      phone.entries.forEach(entry => entry.content === null ? store.removeItem(entry.key) : store.setItem(entry.key, entry.content));
      const meta = JSON.stringify({ version: 2, uid: 'isolated-evidence-user', base: JSON.stringify(PocketDeviceSync.KEYS.map(key => [key, phone.entries.find(entry => entry.key === key).content])), conflict: true });
      store.setItem(PocketDeviceSync.META, meta);
      const reference = await PocketSyncVault.save({ version: 1, local: phone, remote: target, original: PocketDeviceSync.KEYS.map(key => ({ key, content: store.getItem(key) })), meta });
      store.setItem(PocketDeviceSync.JOURNAL, JSON.stringify({ version: 2, rescue: reference, uid: 'isolated-evidence-user' }));
      store.setItem('pocket-last-view-v1', JSON.stringify({page:'video-learning-modes',stage:3,openDetails:['pocket-settings','backup-advanced']}));
    }, { phone, target });
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => PocketNavigation.current().page), 'home');
    assert.equal(await page.locator('#pocket-settings').getAttribute('open'), null);
    assert.equal(await page.locator('#backup-advanced').getAttribute('open'), null);
    assert.equal(await page.evaluate(() => JSON.parse(PocketEnvironment.requireStorage().getItem('pocket-last-view-v1')).stage), 3);
    const before = await page.evaluate(async target => {
      let paused = false; try { PocketDeviceSync.recoveryReady(); } catch (_) { paused = true; }
      if (!paused) throw Error('Expected actual startup journal guard');
      let localBlocked = false; try { await PocketDeviceCloud.readTransactionCloud({ metadataOnly: true }); } catch (error) { localBlocked = error.code === 'EVIDENCE_LOCAL_ONLY'; }
      if (!localBlocked) throw Error('Computer/local-only cloud read must be blocked');
      PocketEnvironment.setMode('cloud-sync');
      const uid = 'isolated-evidence-user', generation = 'isolated-evidence-generation', payload = JSON.stringify(target), hash = PocketCloudBackup.sha;
      const head = { uid, revision: 14, generation, snapshotId: 'isolated-evidence-target', dataHash: await hash(JSON.stringify(target.entries.map(entry => [entry.key, entry.content]))) };
      const cycle = { uid, generation, lastRevision: 14, protocolVersion: 3, rulesVerified: true };
      const manifest = { uid, generation, revision: 14, status: 'complete', formatVersion: 1, chunkCount: 1, bytes: new TextEncoder().encode(payload).length, dataHash: head.dataHash, payloadHash: await hash(payload) };
      const chunk = { uid, generation, index: 0, content: payload, hash: await hash(payload) };
      const adapter = { head: async () => head, generation: async () => cycle, manifest: async () => manifest, chunk: async () => chunk,
        commit: async () => { throw Error('CloudWriteForbidden'); }, writeChunk: async () => { throw Error('CloudWriteForbidden'); } };
      const transport = PocketCloudBackup.createEngine({ adapter, passive: true }); await transport.setUser({ uid });
      const oldBridge = PocketDeviceCloud;
      globalThis.PocketDeviceCloud = Object.freeze({ ...oldBridge, identity: () => ({ uid }), requestSync() {}, readTransactionCloud: async ({ metadataOnly }) => metadataOnly ? { uid, head, generation: cycle } : transport.inspectSync({ fresh: true, cache: false }) });
      for (const id of ['pocket-settings', 'learning-backup-files', 'backup-advanced', 'device-sync-settings']) document.getElementById(id).open = true;
      document.getElementById('device-sync-settings').dispatchEvent(new Event('toggle'));
      const keys = [...PocketLearningBackup.KEYS.map(entry => entry.key), ...PocketTransactionEvidence.RECORDS];
      const store = PocketEnvironment.requireStorage();
      const baseline = { storage: JSON.stringify(keys.map(key => [key, store.getItem(key)])), memory: JSON.stringify(PocketLearningMemoryEvidence.snapshot()) };
      const operations = { storageWrites: 0, upgrades: 0, modes: [] };
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode, ...rest) { operations.modes.push(mode); if (mode !== 'readonly') throw Error('IndexedDBWriteForbidden'); return transaction.call(this, names, mode, ...rest); };
      for (const method of ['setItem', 'removeItem', 'clear']) Storage.prototype[method] = function () { operations.storageWrites++; throw Error('StorageWriteForbidden'); };
      globalThis.evidenceTest = { keys, operations, baseline };
      return baseline;
    }, target);
    assert.equal(await page.locator('#export-sync-transaction-evidence').getAttribute('hidden'), null);
    const downloadEvent = page.waitForEvent('download');
    await page.locator('#export-sync-transaction-evidence').click();
    const download = await downloadEvent, bytes = fs.readFileSync(await download.path()), evidence = JSON.parse(bytes);
    assert.equal(evidence.format, 'pocket-sync-transaction-evidence'); assert.equal(evidence.readOnly, true); assert.equal(evidence.recoveryAuthorized, false);
    assert.equal(evidence.local.validation.valid, true); assert.equal(evidence.local.backup.rawState, phone.rawState);
    assert.equal(evidence.transactions[1].safety.status, 'verified'); assert.equal(evidence.transactions[1].safety.backups.local.status, 'verified');
    assert.equal(evidence.cloud.status, 'verified'); assert.equal(evidence.stability.cloud.changed, false); assert.equal(evidence.stability.local.changed, false);
    const checksum = evidence.checksum; delete evidence.checksum; assert.equal(sha(JSON.stringify(evidence)), checksum.value);
    const after = await page.evaluate(() => ({ storage: JSON.stringify(evidenceTest.keys.map(key => [key, PocketEnvironment.requireStorage().getItem(key)])), memory: JSON.stringify(PocketLearningMemoryEvidence.snapshot()), operations: evidenceTest.operations }));
    assert.equal(after.storage, before.storage); assert.equal(after.memory, before.memory); assert.equal(after.operations.storageWrites, 0); assert.ok(after.operations.modes.every(mode => mode === 'readonly'));
    const missing = await page.evaluate(async () => {
      const reference = JSON.parse(PocketEnvironment.requireStorage().getItem(PocketDeviceSync.JOURNAL)).rescue;
      const absent = await PocketTransactionEvidence.readExisting(reference, indexedDB, 'isolated-missing-evidence-db');
      const raced = await PocketTransactionEvidence.readExisting(reference, { databases: async () => [{ name: 'isolated-race-evidence-db' }], open: name => indexedDB.open(name) }, 'isolated-race-evidence-db');
      return { absent: absent.status, raced: raced.status, databases: (await indexedDB.databases()).map(value => value.name) };
    });
    assert.equal(missing.absent, 'absent'); assert.equal(missing.raced, 'failed');
    assert.ok(!missing.databases.includes('isolated-missing-evidence-db')); assert.ok(!missing.databases.includes('isolated-race-evidence-db'));
    for (const width of [320, 390, 768, 1440]) { await page.setViewportSize({ width, height: 900 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); }
    assert.equal(external, 0); files.forEach((file, index) => assert.deepEqual(fs.readFileSync(file), originalFiles[index]));
    console.log('PASS actual browser startup journal protection + native export download; real IndexedDB readonly safety checks; no new DB on missing/upgrade race; 320/390/768/1440 layouts; unchanged storage/memory/original files; local-only blocked; zero external requests.');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
