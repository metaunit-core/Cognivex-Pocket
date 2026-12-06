'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const playwright = require(path.join(path.dirname(process.execPath), 'node_modules/playwright'));
const root = path.resolve(__dirname, '..');
const files = process.argv.slice(2);
if (!files.length) { console.log('SKIP accepted browser recovery: requires explicitly supplied isolated backup copies.'); process.exit(0); }
if (![2, 3].includes(files.length)) throw Error('Provide isolated phone, verified cloud and optionally iPad backup paths.');
const originals = files.map(file => fs.readFileSync(file));
const [phone, cloud] = originals.map(bytes => JSON.parse(bytes));
const digest = text => createHash('sha256').update(text).digest('hex');
const url = 'https://metaunit-core.github.io/Cognivex-Pocket/';
(async () => {
  const browser = await playwright.chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  let external = 0;
  await context.route('**/*', async route => {
    const requested = new URL(route.request().url());
    if (requested.origin !== new URL(url).origin) { external++; return route.abort(); }
    const relative = requested.pathname.replace('/Cognivex-Pocket/', '').replace(/^$/, 'index.html');
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { return route.fulfill({ body: fs.readFileSync(file), contentType: ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream' }); }
    catch (_) { return route.fulfill({ status: 404, body: '' }); }
  });
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(backup => {
      const store = PocketEnvironment.requireStorage();
      backup.entries.forEach(entry => entry.content === null ? store.removeItem(entry.key) : store.setItem(entry.key, entry.content));
    }, phone);
    await page.reload({ waitUntil: 'networkidle' });
    const result = await page.evaluate(async ({ phone, cloud }) => {
      const store = PocketEnvironment.requireStorage(), keys = PocketDeviceSync.KEYS;
      if (store.getItem(keys[0]) !== phone.rawState) throw Error('Application initialization changed phone learning data');
      const sha = PocketCloudBackup.sha;
      const generation = 'c23393e2-e582-4183-ac3f-baf9eecbd183', uid = 'isolated-browser-user';
      const payload = JSON.stringify(cloud);
      const head = { uid, generation, revision: 14, snapshotId: 'isolated-revision-14', dataHash: await sha(JSON.stringify(cloud.entries.map(entry => [entry.key, entry.content]))) };
      const manifest = { uid, generation, revision: 14, formatVersion: 1, status: 'complete', chunkCount: 1, bytes: new TextEncoder().encode(payload).length, payloadHash: await sha(payload), dataHash: head.dataHash };
      const chunk = { uid, generation, index: 0, content: payload, hash: await sha(payload) };
      let writes = 0;
      const adapter = { head: async () => head, generation: async () => ({ uid, generation, lastRevision: 14, protocolVersion: 3, rulesVerified: true }), manifest: async () => manifest, chunk: async () => chunk,
        writeChunk: async () => { writes++; throw Error('No cloud writes permitted'); }, commit: async () => { writes++; throw Error('No cloud writes permitted'); } };
      const sum = 'a'.repeat(64);
      const meta = { version: 2, uid, generation, revision: 13, snapshotId: 'isolated-base', conflict: true,
        base: JSON.stringify(keys.map(key => [key, phone.entries.find(entry => entry.key === key).content])),
        approval: { phoneVerified: true, authority: 'ipad', authorityHash: sum, phoneReceivedChecksum: sum, sourceChecksums: { ipad: sum, phone: sum, cloud: sum } } };
      store.setItem(PocketDeviceSync.META, JSON.stringify(meta));
      PocketLearning.showHome();
      document.querySelectorAll('#pocket-settings[open]').forEach(node => { node.open = false; });
      PocketEnvironment.setMode('cloud-sync');
      const transport = PocketCloudBackup.createEngine({ adapter, passive: true });
      await transport.setUser({ uid });
      const engine = PocketDeviceSync.create({ transport, adapter, activationAllowed: true, manualOnly: true, hasInput: () => PocketDeviceSyncUI.hasInput(),
        applyMemory: (value, options) => PocketSyncMemory.apply(value, options), exclusive: work => PocketDataDeletion.exclusive(work) });
      await engine.setUser({ uid });
      await engine.acceptedCloudRecovery(false);
      await engine.acceptedCloudRecovery(true);
      for (const key of keys) if (store.getItem(key) !== cloud.entries.find(entry => entry.key === key).content) throw Error('Core mismatch: ' + key);
      const bound = JSON.parse(store.getItem(PocketDeviceSync.META));
      const safe = await PocketSyncVault.read(bound.rescueKey);
      if (safe.local.rawState !== phone.rawState) throw Error('Original phone not preserved');
      const current = PocketNavigation.current();
      if (current.page !== 'relearning') throw Error('Learning continuation not restored: ' + JSON.stringify(current));
      const report = await PocketLearningBackup.verify(JSON.stringify(await PocketLearningBackup.create()));
      const state = JSON.parse(store.getItem(keys[0]));
      const batches = state.materials.flatMap(material => material.relearningHistory || []);
      const historyRuns = batches.reduce((count, batch) => count + batch.groups.reduce((n, group) => n + group.runs.length, 0), 0);
      const safetyExport = await PocketLearningBackup.verify(JSON.stringify(safe.local));
      await engine.archive('load');
      await engine.dispose(); transport.dispose();
      PocketEnvironment.setMode('local-only');
      return { valid: report.valid, materials: report.materials, groups: report.groups, runs: report.runs, batches: batches.length, historyRuns, conflict: bound.conflict, page: current.page, writes, safetyValid: safetyExport.valid };
    }, { phone, cloud });
    assert.deepEqual(result, { valid: true, materials: 51, groups: 233, runs: 763, batches: 9, historyRuns: 56, conflict: false, page: 'relearning', writes: 0, safetyValid: true });
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.evaluate(() => PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')), cloud.rawState);
    const second = await context.newPage();
    await second.goto(url, { waitUntil: 'networkidle' });
    assert.equal(await second.evaluate(() => PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')), cloud.rawState);
    assert.equal(await second.evaluate(() => PocketEnvironment.mode), 'local-only');
    files.forEach((file, index) => assert.equal(digest(fs.readFileSync(file)), digest(originals[index])));
    assert.equal(external, 0);
    console.log('PASS real application browser lifecycle, native snapshot transport, IndexedDB safety readback/export verification, exact core data, 9/56 history, continuation, repeated load, reload/reopen, local-only, unchanged originals, zero external requests:', result);
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
