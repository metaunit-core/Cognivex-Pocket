'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const playwright = require(path.join(path.dirname(process.execPath), 'node_modules/playwright'));
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/firebase-emulator-tools/auto-sync-release-browser');
const origin = 'https://metaunit-core.github.io';
(async () => {
  fs.mkdirSync(output, {recursive:true});
  const browser = await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  try {
    for (const width of [320,390,430,1440]) {
      const context = await browser.newContext({viewport:{width,height:900}});
      let firebaseRequests = 0;
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (/firebasejs|googleapis\.com|firebaseio\.com/.test(url.href)) firebaseRequests++;
        if (url.origin !== origin || !url.pathname.startsWith('/Cognivex-Pocket/')) return route.abort();
        const file = path.resolve(root, '.' + url.pathname.slice('/Cognivex-Pocket'.length).replace(/\/$/,'/index.html'));
        if (!file.startsWith(root + path.sep)) return route.abort();
        try { await route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)] || 'text/plain'}); }
        catch (_) { await route.fulfill({status:404,body:''}); }
      });
      await context.addInitScript(() => {
        const open = indexedDB.open.bind(indexedDB);
        window.__syncDatabaseOpens = [];
        indexedDB.open = (name,version) => { window.__syncDatabaseOpens.push(name); return open(name,version); };
        localStorage.setItem('pocket-last-view-v1', JSON.stringify({page:'home'}));
        localStorage.setItem('firebase:authUser:old-isolated-fixture','not-a-real-account');
      });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin + '/Cognivex-Pocket/', {waitUntil:'networkidle'});
      assert.equal(await page.evaluate(() => PocketEnvironment.mode),'local-only');
      assert.equal(await page.locator('#sync-wizard-transfer').isDisabled(),true);
      assert.equal(await page.locator('#sync-wizard-enable').isDisabled(),true);
      const lockedWizard = await page.evaluate(async () => {try {await PocketDeviceCloud.bootstrap('upload',{role:'ipad'});return false;}catch(error){return /本阶段仅开放/.test(error.message);}});
      assert.equal(lockedWizard,true);
      const diagnosticReadOnly = await page.evaluate(async () => {
        const before = Object.entries(localStorage);
        document.getElementById('sync-wizard-diagnose').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        return JSON.stringify(before) === JSON.stringify(Object.entries(localStorage)) && document.getElementById('sync-wizard-diagnostics').textContent.includes('无需手机或云端文件');
      });
      assert.equal(diagnosticReadOnly,true);
      assert.equal(await page.evaluate(() => PocketSyncBootstrap.UPLOAD_ENABLED),true);
      assert.equal(await page.evaluate(() => PocketSyncBootstrap.PRODUCTION_ENABLED && PocketDeviceSync.PRODUCTION_ENABLED),true);
      assert.deepEqual(await page.evaluate(() => window.__syncDatabaseOpens),[]);
      assert.match(await page.locator('#device-sync-status').textContent(), /本地数据模式/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      await page.screenshot({path:path.join(output,`home-${width}.png`),fullPage:true});
      await page.locator('#pocket-settings > summary').click();
      await page.locator('#backup-advanced > summary').click();
      await page.locator('#device-sync-settings > summary').click();
      await page.locator('#device-sync-settings').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#device-sync-inspect').isDisabled(),true);
      assert.equal(await page.locator('#device-sync-cloud-export').isDisabled(),true);
      assert.equal(await page.locator('#firebase-login').isDisabled(),true);
      await page.locator('#device-sync-settings').screenshot({path:path.join(output,`settings-${width}.png`)});
      await page.locator('#sync-initialization-wizard > summary').click();
      await page.locator('#sync-initialization-wizard').scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      assert.equal(await page.locator('#sync-wizard-transfer').isDisabled(),true);
      assert.equal(await page.locator('#sync-wizard-enable').isDisabled(),true);
      await page.locator('#sync-initialization-wizard').screenshot({path:path.join(output,`initialization-wizard-${width}.png`)});
      if (width === 390) {
        const backups = await page.evaluate(async () => {
          const make = async state => JSON.stringify(await PocketLearningBackup.createFromEntries(PocketLearningBackup.KEYS.map(({key}) => ({key,content:key==='cognivex-pocket-state'?JSON.stringify(state):null}))));
          const ipad = {version:1,review:{lastReviewedAt:null},currentSession:null,materials:[{id:'ipad-preserved',title:'隔离 iPad 模拟资料',groups:[{id:'group-1',runs:[{startedAt:1,completedAt:2}]}]}]};
          const phone = {version:1,review:{lastReviewedAt:null},currentSession:null,materials:[{id:'phone-unique',groups:[]}]};
          const cloud = {version:1,review:{lastReviewedAt:null},currentSession:null,materials:[]};
          return {ipad:await make(ipad),phone:await make(phone),cloud:await make(cloud)};
        });
        const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key])=>!['pocket-last-view-v1','pocket-view-history-v1'].includes(key)).sort()));
        await page.locator('#sync-ipad-candidate > summary').click();
        await page.locator('#sync-ipad-candidate-file').setInputFiles({name:'isolated-ipad.json',mimeType:'application/json',buffer:Buffer.from(backups.ipad)});
        await page.locator('#sync-ipad-candidate-check').click();
        await page.waitForFunction(() => document.getElementById('sync-ipad-candidate-result').textContent.includes('iPad 候选校验通过'));
        assert.equal(await page.evaluate(() => PocketSyncBootstrap.PRODUCTION_ENABLED),true);
        assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key])=>!['pocket-last-view-v1','pocket-view-history-v1'].includes(key)).sort())),before);
        await page.locator('#sync-preflight-files > summary').click();
        for (const role of ['ipad','phone','cloud']) await page.locator('#sync-backup-'+role).setInputFiles({name:role+'.json',mimeType:'application/json',buffer:Buffer.from(backups[role])});
        await page.locator('#sync-preflight-check').click();
        await page.waitForFunction(() => document.getElementById('sync-preflight-result').textContent.includes('未执行导入'));
        const result = await page.locator('#sync-preflight-result').textContent();
        assert.match(result,/ipad-preserved/); assert.match(result,/phone-unique/);
        assert.match(result,/iPad（优先候选，不自动选定）/);
        assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key])=>!['pocket-last-view-v1','pocket-view-history-v1'].includes(key)).sort())),before);
        assert.equal(firebaseRequests,0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
        await page.evaluate(() => window.scrollTo(0,0));
        await page.screenshot({path:path.join(output,'ipad-protection-390.png'),fullPage:true});
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.evaluate(() => PocketEnvironment.mode),'local-only');
      assert.equal(firebaseRequests,0);
      if (width === 390) {
        const result = await page.evaluate(async () => {
          PocketEnvironment.setMode('cloud-sync');
          const localSeed = PocketStorage.loadState();
          localSeed.materials.push({id:'browser-initial',subject:'隔离测试',title:'隔离基线',groups:[],status:'learning'});
          PocketStorage.saveState(localSeed); PocketSyncMemory.apply(localSeed);
          const uid = 'isolated-browser', generation = 'isolated_browser_generation';
          let remote;
          async function seal(backup, revision) {
            const content = JSON.stringify(backup), hash = await PocketCloudBackup.sha(content);
            const dataHash = await PocketCloudBackup.sha(JSON.stringify(backup.entries.map(entry => [entry.key,entry.content])));
            remote = { backup, chunk:{uid,generation,index:0,content,hash}, manifest:{uid,generation,formatVersion:1,status:'complete',chunkCount:1,bytes:new TextEncoder().encode(content).length,payloadHash:hash,dataHash,revision}, head:{uid,generation,revision,snapshotId:'snapshot-'+revision,dataHash} };
          }
          await seal(await PocketLearningBackup.create(),1);
          const adapter = { head:async()=>remote.head,manifest:async()=>remote.manifest,chunk:async()=>remote.chunk,
            generation:async()=>({uid,generation,protocolVersion:3,rulesVerified:true,lastRevision:remote.head.revision}),watchHead:()=>()=>{} };
          const transport = PocketCloudBackup.createEngine({adapter,passive:true});
          await transport.setUser({uid});
          const controller = PocketDeviceSync.create({transport,adapter,activationAllowed:true,
            setTimeout:()=>0,clearTimeout:()=>{},hasInput:()=>PocketDeviceSyncUI.hasInput(),
            applyMemory:value=>PocketSyncMemory.apply(value),onChange:view=>PocketDeviceSyncUI.render(view)});
          await controller.setUser({uid});
          const preview = await controller.inspect();
          await controller.initialize(preview,{confirmed:true,authority:'ipad',differencesReviewed:true,restoreTestConfirmed:true,phoneReceptionConfirmed:true,phoneReceivedBackup:preview.local,backups:{ipad:preview.local,phone:preview.local,cloud:remote.backup}});
          const incoming = JSON.parse(remote.backup.rawState);
          incoming.materials.push({id:'browser-remote',subject:'隔离测试',title:'远端资料',groups:[],status:'learning'});
          const updated = remote.backup.entries.map(({key,content})=>({key,content:key==='cognivex-pocket-state'?JSON.stringify(incoming):content}));
          await seal(await PocketLearningBackup.createFromEntries(updated),2);
          await controller.retry();
          const synced = controller.view().status;
          incoming.future = {padding:'x'.repeat(800000)};
          const largeEntries = remote.backup.entries.map(({key,content})=>({key,content:key==='cognivex-pocket-state'?JSON.stringify(incoming):content}));
          const largeBackup = await PocketLearningBackup.createFromEntries(largeEntries);
          const largeBytes = new TextEncoder().encode(JSON.stringify(largeBackup)).length;
          await seal(largeBackup,3); await controller.retry();
          const reference = PocketDeviceSync.safetyReference();
          const safety = await PocketSyncVault.read(reference);
          await PocketSyncVault.close();
          const reopenedSafety = await PocketSyncVault.read(reference);
          let corruptedRejected = false;
          try { await PocketSyncVault.read({...reference,checksum:'0'.repeat(64)}); } catch (_) { corruptedRejected=true; }
          const largeApplied = JSON.parse(PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')).future.padding.length;
          const safetyPersisted = safety.remote.rawState === reopenedSafety.remote.rawState;
          PocketLearning.startNewMaterial();
          const state = JSON.parse(PocketEnvironment.requireStorage().getItem('cognivex-pocket-state'));
          await controller.dispose(); transport.dispose();
          return {synced,material:state.materials.find(material=>material.id==='browser-remote')?.id,draft:!!state.currentSession?.draft,
            largeBytes,largeApplied,safetyPersisted,corruptedRejected,safetyKind:reference.kind,
            pointerSize:PocketEnvironment.requireStorage().getItem('pocket-sync-vault-latest-v1').length};
        });
        assert.match(result.synced,/云端数据已同步/);
        assert.equal(result.material,'browser-remote');
        assert.equal(result.draft,true,'real application writes must use updated in-memory state');
        assert.ok(result.largeBytes>1600000); assert.equal(result.largeApplied,800000);
        assert.equal(result.safetyPersisted,true); assert.equal(result.corruptedRejected,true);
        assert.equal(result.safetyKind,'indexeddb'); assert.ok(result.pointerSize<256);
        await page.locator('#pocket-settings > summary').click();
        await page.locator('#backup-advanced > summary').click();
        await page.locator('#device-sync-settings > summary').click();
        for (const source of ['local','remote']) {
          await page.locator('#sync-safety-source').selectOption(source);
          const received = page.waitForEvent('download');
          await page.locator('#sync-safety-export').click();
          const download = await received, stream = await download.createReadStream(), chunks = [];
          for await (const chunk of stream) chunks.push(chunk);
          const backup = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          assert.equal(await page.evaluate(async backup=>(await PocketLearningBackup.verify(JSON.stringify(backup))).valid,backup),true);
        }
        await page.screenshot({path:path.join(output,'isolated-receive-390.png'),fullPage:true});
        assert.equal(firebaseRequests,0);
      }
      if (width === 430) {
        const firstReceive = await page.evaluate(async () => {
          PocketEnvironment.setMode('cloud-sync');
          const local = await PocketLearningBackup.create();
          const source = JSON.parse(local.rawState);
          source.materials.push({id:'bootstrap-browser-ipad',subject:'隔离测试',title:'合成候选',groups:[],status:'learning'});
          const authority = await PocketLearningBackup.createFromEntries(local.entries.map(({key,content}) => ({key,content:key==='cognivex-pocket-state'?JSON.stringify(source):content})));
          const head = {uid:'bootstrap-browser',generation:'isolated-bootstrap-generation',revision:2,snapshotId:'isolated-bootstrap-snapshot',dataHash:'isolated'};
          const transport = {inspectSync:async()=>({uid:head.uid,head,snapshot:{backup:authority}}),commitSync:async()=>{throw Error('phone must not upload');}};
          const controller = PocketSyncBootstrap.create({uid:head.uid,activationAllowed:true,transport,hasInput:()=>false,applyMemory:value=>PocketSyncMemory.apply(value)});
          const receipt = await controller.receive({ipad:authority,phone:local,cloud:local},{confirmed:true,authority:'ipad',differencesReviewed:true,restoreTestConfirmed:true,offDeviceCopiesConfirmed:true,reviewedSourceChecksums:{phone:local.checksum.value,cloud:local.checksum.value}},head);
          const before = PocketEnvironment.requireStorage().getItem('cognivex-pocket-state');
          PocketLearning.startNewMaterial();
          const after = JSON.parse(PocketEnvironment.requireStorage().getItem('cognivex-pocket-state'));
          return {verified:receipt.approval.phoneVerified,received:JSON.parse(before).materials.some(material=>material.id==='bootstrap-browser-ipad'),memoryUpdated:after.materials.some(material=>material.id==='bootstrap-browser-ipad') && !!after.currentSession?.draft,baseline:PocketEnvironment.requireStorage().getItem('pocket-device-sync-v1'),phase:controller.status().phase};
        });
        assert.deepEqual(firstReceive,{verified:true,received:true,memoryUpdated:true,baseline:null,phase:'received'});
        assert.equal(firebaseRequests,0);
      }
      if (width === 320) {
        const protectedBytes = await page.evaluate(async () => {
          const store = PocketEnvironment.requireStorage();
          const safety = await PocketSyncVault.save({local:await PocketLearningBackup.create()});
          store.setItem(PocketSyncBootstrap.JOURNAL,JSON.stringify({version:1,phase:'applying',uid:'isolated-interruption',safety}));
          return store.getItem('cognivex-pocket-state');
        });
        await page.reload({waitUntil:'networkidle'});
        assert.equal(await page.evaluate(() => PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')),protectedBytes);
        assert.match(await page.evaluate(() => PocketStorage.getNotice()),/禁止写入/);
        assert.equal(await page.evaluate(() => {try {PocketStorage.saveState(PocketStorage.loadState());return false;}catch(_) {return true;}}),true);
      }
      assert.deepEqual(errors,[]);
      await context.close();
    }
    console.log('PASS real app, intercepted static files only: 320/390/430/1440px, default production local-only, reload, no Firebase SDK/Auth/Firestore requests, no overflow or page errors. Screenshots: '+output);
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
