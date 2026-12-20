'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const { chromium } = require(path.join(path.dirname(process.execPath), 'node_modules/playwright'));
const { fenced } = require('./helpers/pocket-generation-fixture.cjs');
const { seed } = require('./helpers/pocket-learning-ui.cjs');
const synthetic = require('./helpers/original-learning-fixture.cjs')(seed(3), Date.now()-30*86400000);
const root = path.resolve(__dirname, '..'), origin = 'https://metaunit-core.github.io/Cognivex-Pocket/';
const supplied = process.env.POCKET_ISOLATED_IPAD_BACKUP && fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP, 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
const service = `export async function connectFirebase(){return {adapter:new Proxy({watchHead(uid,handler){globalThis.__watch=handler;return()=>{globalThis.__watch=null;};},watchDeviceStates(uid,handler){handler([]);return()=>{};},async readDeviceStates(){return[];}},{get(target,key){return target[key]||((...args)=>globalThis.__cloudRPC(key,args.filter(value=>typeof value!=='function')));}}),observe(handler){globalThis.__auth=user=>{globalThis.__mockUser=user;return handler(user);};queueMicrotask(()=>handler(globalThis.__mockUser||null));return()=>{};}};}`;
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const cloud = fenced(); cloud.rotate('isolated-continuation-generation'); cloud.cycles.get('A').protocolVersion = 3;
  const pages = new Set(), contexts = [], errors = [], external = [];
  let offline = new Set(), authority;
  const commit = cloud.adapter.commit;
  cloud.adapter.commit = async (...args) => {
    await commit(...args);
    for (const page of pages) if (!page.isClosed()) setImmediate(() => page.evaluate(() => globalThis.__watch?.()).catch(() => {}));
  };
  async function device(width) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' }); contexts.push(context);
    await context.addInitScript(() => localStorage.setItem('pocket-device-mode-v1', JSON.stringify({ version: 1, mode: 'cloud-sync', authorized: true })));
    await context.exposeBinding('__cloudRPC', ({ page }, method, args) => {
      if (offline.has(context)) throw Error('isolated offline');
      if (['initializeGeneration', 'verifyWriteFence', 'inspectCloudDeletion', 'prune'].includes(method)) throw Error('forbidden isolated operation');
      if (typeof cloud.adapter[method] !== 'function') throw Error('unknown isolated method: ' + method);
      return cloud.adapter[method](...args);
    });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (!url.href.startsWith(origin)) { external.push(url.origin); return route.abort(); }
      if (url.pathname.endsWith('/js/firebase-adapter.js')) return route.fulfill({ body: service, contentType: 'text/javascript' });
      const file = path.resolve(root, '.' + url.pathname.slice('/Cognivex-Pocket'.length).replace(/\/$/, '/index.html'));
      if (!file.startsWith(root + path.sep)) return route.abort();
      try { await route.fulfill({ body: fs.readFileSync(file), contentType: ({ '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' })[path.extname(file)] || 'text/plain' }); }
      catch (_) { await route.fulfill({ status: 404, body: '' }); }
    });
    const page = await context.newPage(); pages.add(page); page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin, { waitUntil: 'networkidle' }); await page.waitForFunction(() => !!globalThis.__auth);
    return { page, context };
  }
  async function install(device) {
    let page = device.page;
    await page.evaluate(() => {PocketEnvironment.setMode('local-only');return PocketDataDeletion.clearLocal(localStorage.getItem('cognivex-pocket-state'));});
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(state=>{
      localStorage.setItem('cognivex-pocket-state',JSON.stringify(state));
      localStorage.setItem('pocket-cloud-control-v1',JSON.stringify({version:1,owner:null,bound:false,dirty:true,pause:'isolated synthetic phone protection'}));
    },synthetic);
    const head = cloud.heads.get('A');
    await page.evaluate(async ({ text, head }) => {
      PocketSyncBootstrap = { ...PocketSyncBootstrap, reference: { ...PocketSyncBootstrap.reference, receivedHead: head } };
      const oldCloud = await PocketLearningBackup.create();
      const transport = PocketCloudBackup.createEngine({ adapter: { head: (...args) => __cloudRPC('head', args), generation: (...args) => __cloudRPC('generation', args), manifest: (...args) => __cloudRPC('manifest', args), chunk: (...args) => __cloudRPC('chunk', args) }, passive: true });
      await transport.setUser({ uid: 'A' });
      const controller = PocketSyncBootstrap.create({ uid: 'A', transport, authorityFileHash: await PocketCloudBackup.sha(text), initialHead: { ...head, revision: 3 }, receivedHead: head, activationAllowed: true, uploadOnly: true, receiveAllowed: true, hasInput: () => false, applyMemory: value => PocketSyncMemory.apply(value) });
      await controller.receive({ policy: 'ipad-authority-v1', ipad: text, cloud: oldCloud }, { authority: 'ipad', confirmed: true, differencesReviewed: true, restoreTestConfirmed: true, offDeviceCopiesConfirmed: true, discardPhoneConfirmed: true, phoneProtectionHandoffConfirmed: true, reviewedSourceChecksums: { cloud: oldCloud.checksum.value } }, head);
      transport.dispose(); await __auth({ uid: 'A' });
    }, { text: JSON.stringify(authority), head });
    await page.waitForFunction(()=>PocketDeviceCloud.identity()?.uid==='A' && PocketDeviceCloud.dataStatus().state==='ready');
    await page.evaluate(()=>PocketDeviceCloud.bootstrap('enable', { role: 'phone', expectedUid: 'A', evidence: { confirmed: true, phoneReceivedConfirmed: true } }));
    assert.equal(await page.evaluate(() => !!localStorage.getItem(PocketDeviceSync.META)), true);
  }
  const core = page => page.evaluate(() => JSON.stringify(PocketDeviceSync.KEYS.map(key => [key, localStorage.getItem(key)])));
  const sameCore = (left,right) => assert.ok(left===right,'完整三个核心键原文不一致（不输出学习正文）');
  const revision = page => page.evaluate(() => JSON.parse(localStorage.getItem(PocketDeviceSync.META)).revision);
  async function trainingEntry(page,host){
    const entry=page.locator(host+' .output-entry').filter({hasText:'训练内化'});
    await entry.evaluate(node=>{for(let parent=node.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;});
    await entry.click();
  }
  async function caughtUp(device) {
    const expected = cloud.heads.get('A').revision;
    await device.page.evaluate(()=>{document.activeElement?.blur();return PocketDeviceCloud.archive('load');});
    await device.page.waitForFunction(value => JSON.parse(localStorage.getItem(PocketDeviceSync.META))?.revision === value, expected, { timeout: 30000 });
  }
  async function foreground(device) { await device.page.evaluate(() => { dispatchEvent(new Event('blur')); dispatchEvent(new Event('focus')); dispatchEvent(new Event('online')); }); }
  async function advance(device, backwards = false) {
    const view=device.page.locator('#video-learning-system');
    if(await view.locator('.question-fusion-next:visible').count())return view.locator('.question-fusion-next:visible').first().click();
    if(await view.locator('.question-success-next:visible').count())return view.locator('.question-success-next:visible').click();
    const position = await device.page.evaluate(() => PocketVideoLearning.progress(PocketStorage.loadState()).question);
    if (backwards) return device.page.locator('#video-learning-system .video-learning-step-actions button').first().click();
    if (position === 3) return device.page.locator('#video-learning-system .question-teaching-success button').click();
    if (position === 4) return device.page.locator('#video-learning-system .question-next-study').click();
    return device.page.locator('#video-learning-system .video-learning-step-actions button').nth(1).click();
  }
  async function nextQuestion(device){
    const route=await device.page.evaluate(()=>PocketNavigation.current());
    // The four-phase guide intentionally hides its question counter. Exercise
    // the still-supported legacy counter through its actual visible UI.
    await device.page.evaluate(()=>PocketVideoLearningUI.open({view:'question'}));
    await device.page.locator('#video-learning-system').getByRole('button',{name:'下一题',exact:true}).click();
    await device.page.evaluate(async route=>{PocketVideoLearningUI.open(route);await PocketLearningContinuation.capture();},route);
  }
  async function saved(device) {
    await device.page.evaluate(async()=>{await new Promise(resolve=>setTimeout(()=>setTimeout(resolve,0),0));await PocketLearningContinuation.ready();});
    await device.page.evaluate(()=>{document.activeElement?.blur();return PocketDeviceCloud.archive('save');});
    const expected=cloud.heads.get('A');
    try{await device.page.waitForFunction(head => {const meta=JSON.parse(localStorage.getItem(PocketDeviceSync.META));return !localStorage.getItem(PocketLearningContinuation.KEY)&&meta?.revision===head.revision&&meta?.snapshotId===head.snapshotId&&!meta.conflict;}, expected, { timeout: 30000 });}
    catch(error){console.error('isolated sync diagnostics',await device.page.evaluate(()=>({status:document.getElementById('device-sync-status').textContent,account:PocketDeviceCloud.accountStatus(),data:PocketDeviceCloud.dataStatus(),session:PocketCloudSession.state(),pending:!!localStorage.getItem(PocketLearningContinuation.KEY),view:PocketNavigation.current(),build:PocketBuild?.id})));throw error;}
  }
  async function publishIsolatedBackup(backup) {
    const previous = cloud.heads.get('A'), revision = previous.revision + 1, id = 'isolated-compatibility-' + revision;
    const payload = JSON.stringify(backup), state = JSON.parse(backup.rawState);
    const head = {...previous,revision,snapshotId:id,dataHash:sha(JSON.stringify(backup.entries.map(entry=>[entry.key,entry.content])))};
    cloud.heads.set('A',head);cloud.cycles.get('A').lastRevision=revision;
    cloud.manifests.set('A/'+id,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:state.materials.length,groups:state.materials.reduce((total,material)=>total+material.groups.length,0),runs:state.materials.reduce((total,material)=>total+material.groups.reduce((count,group)=>count+(group.runs||[]).length,0),0)}});
    cloud.chunks.set('A/'+id+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});cloud.stats.commits++;
    for(const page of pages)if(!page.isClosed())await page.evaluate(()=>globalThis.__watch?.());
  }
  try {
    const tablet = await device(1024), phone = await device(390);
    if(!supplied)await tablet.page.evaluate(state=>localStorage.setItem('cognivex-pocket-state',JSON.stringify(state)),synthetic);
    authority = supplied ? JSON.parse(supplied) : await tablet.page.evaluate(() => PocketLearningBackup.create());
    assert.equal(await tablet.page.evaluate(async backup => (await PocketLearningBackup.verify(JSON.stringify(backup))).valid, authority), true);
    const payload = JSON.stringify(authority), hash = sha(payload), id = 'isolated-authority-snapshot';
    const head = { uid: 'A', generation: cloud.cycles.get('A').generation, revision: 4, snapshotId: id, dataHash: sha(JSON.stringify(authority.entries.map(entry => [entry.key, entry.content]))) };
    cloud.heads.set('A', head); cloud.cycles.get('A').lastRevision = 4;
    const authorityState=JSON.parse(authority.rawState);
    cloud.manifests.set('A/' + id, { ...head, formatVersion: 1, status: 'complete', chunkCount: 1, bytes: Buffer.byteLength(payload), payloadHash: hash, counts: { materials: authorityState.materials.length, groups: authorityState.materials.reduce((n,m)=>n+m.groups.length,0), runs: authorityState.materials.reduce((n,m)=>n+m.groups.reduce((n,g)=>n+g.runs.length,0),0) } });
    cloud.chunks.set('A/' + id + '/0', { uid: 'A', generation: head.generation, index: 0, content: payload, hash });
    await install(tablet); await install(phone);
    const initialCore = await core(tablet.page), marker = await phone.page.evaluate(() => localStorage.getItem('pocket-local-reset-v1'));
    sameCore(await core(phone.page), initialCore);
    assert.equal(cloud.stats.commits, 0, 'upgrade and binding cannot upload navigation');
    await tablet.page.evaluate(() => PocketVideoLearningUI.open({ view: 'question', learningMode: 'bottomUp' }));
    await advance(tablet);
    await saved(tablet); await caughtUp(phone);
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'video-learning');
    sameCore(await core(phone.page), await core(tablet.page));
    assert.equal(await phone.page.evaluate(() => PocketVideoLearning.progress(PocketStorage.loadState()).question), await tablet.page.evaluate(() => PocketVideoLearning.progress(PocketStorage.loadState()).question));
    const questionBefore = await tablet.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.loadState()).currentQuestion);
    await nextQuestion(tablet); await saved(tablet);await caughtUp(phone);
    assert.equal(await phone.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.loadState()).currentQuestion),questionBefore+1);
    await foreground(tablet);
    await advance(phone);
    await saved(phone); await caughtUp(tablet);
    sameCore(await core(phone.page), await core(tablet.page));
    assert.equal(await tablet.page.evaluate(() => PocketNavigation.current().learningMode), 'bottomUp');
    const stable = cloud.stats.commits;
    await phone.page.reload({ waitUntil: 'networkidle' }); await phone.page.evaluate(() => __auth({ uid: 'A' })); await caughtUp(phone);
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'video-learning');
    await phone.page.waitForTimeout(1800); assert.equal(cloud.stats.commits, stable, 'refresh and remote restore cannot echo-upload');
    await phone.page.evaluate(() => PocketNavigation.navigate({ page: 'home' }));
    await phone.page.locator('#pocket-settings > summary').click();
    await phone.page.waitForTimeout(1200); assert.equal(cloud.stats.commits, stable, 'settings cannot replace the learning position');
    await phone.page.locator('#pocket-settings > summary').click(); await foreground(phone);
    offline.add(phone.context); await phone.page.evaluate(() => dispatchEvent(new Event('offline')));
    await phone.page.evaluate(() => PocketVideoLearningUI.open({ view: 'question', learningMode: 'bottomUp' }));
    await advance(phone);
    await phone.page.waitForTimeout(1300); assert.equal(cloud.stats.commits, stable);
    await foreground(tablet); offline.delete(phone.context); await phone.page.evaluate(() => dispatchEvent(new Event('online')));
    await saved(phone); await caughtUp(tablet); sameCore(await core(phone.page), await core(tablet.page));
    assert.equal(await tablet.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.loadState()).question),3);
    await phone.page.reload({ waitUntil: 'networkidle' }); await phone.page.evaluate(() => __auth({ uid: 'A' }));
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'video-learning');
    await foreground(phone);
    await tablet.page.evaluate(() => PocketNavigation.navigate({page:'home'}));
    await tablet.page.locator('#home-learned-shortcut').click(); await tablet.page.locator('#learned-material-details').click();
    await tablet.page.locator('#material-list-items input[type="checkbox"]').first().click();
    await tablet.page.waitForFunction(()=>document.querySelector('#material-list-items input[type="checkbox"]')?.checked===true);
    await tablet.page.locator('#relearn-selected-materials').click();
    await saved(tablet); await caughtUp(phone);
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'relearning');
    assert.equal(await phone.page.evaluate(() => JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState()))), await tablet.page.evaluate(() => JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState()))));
    await tablet.page.evaluate(async () => {
      await PocketCloudSession.check();
      const state = PocketStorage.loadState(), material = state.materials[0];
      const next = PocketStorage.updateMaterialSummary(material.id, (material.questionSummary || '') + '\nisolated-continuation-note', material.questionSummary || '');
      const recorded = PocketStorage.updateState(next, updated => {
        const expected = PocketRelearning.checkpoint(updated);
        PocketRelearning.metrics(updated, expected, 'latestAccuracyPercent', 80, '8/10');
        PocketRelearning.metrics(updated, expected, 'latestDurationMinutes', 12.5);
        updated.continuationFutureProbe = {nested:{saved:true}};
      }); PocketSyncMemory.apply(recorded);
    });
    await trainingEntry(tablet.page,'#relearning');
    await saved(tablet); await caughtUp(phone);
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'relearning' && PocketNavigation.current().outputPage === 'questions');
    sameCore(await core(phone.page), await core(tablet.page));
    assert.equal(await phone.page.evaluate(() => PocketRelearning.current(PocketStorage.loadState()).run.durationMinutes), 12.5);
    await tablet.page.evaluate(() => PocketNavigation.navigate({page:'output-sop',model:'problems',level:'operational',underlying:{page:'relearning'}}));
    await tablet.page.locator('#output-operational-view .operational-modes button').nth(1).click();
    await saved(tablet); await caughtUp(phone);
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'output-sop');
    assert.equal(await phone.page.locator('#output-operational-view .operational-modes button[aria-pressed="true"]').textContent(), '简短提示');
    await tablet.page.locator('#output-operational-view > .operational-stage > summary').first().click();
    await tablet.page.locator('#output-operational-view .operational-status-button:visible').first().click();
    await tablet.page.locator('#output-operational-view .operational-status-menu:visible button').nth(1).click(); await saved(tablet);await caughtUp(phone);
    assert.equal(await phone.page.evaluate(()=>PocketOutputSOP.exportOperational('problems').steps.some(entry=>entry[1].state==='doing')),true);
    await phone.page.close(); phone.page = await phone.context.newPage(); pages.add(phone.page); phone.page.on('pageerror', error => errors.push(error.message));
    await phone.page.goto(origin, {waitUntil:'networkidle'}); await phone.page.evaluate(() => __auth({uid:'A'}));
    await phone.page.waitForFunction(() => PocketNavigation.current().page === 'output-sop');
    assert.equal(await phone.page.locator('#output-operational-view .operational-modes button[aria-pressed="true"]').textContent(), '简短提示');
    assert.equal(await phone.page.evaluate(()=>PocketOutputSOP.exportOperational('problems').steps.some(entry=>entry[1].state==='doing')),true);
    await phone.page.evaluate(() => PocketRelearning.open({outputPage:'questions'}));
    const ratio = phone.page.locator('#relearning input[placeholder="例如：8/10"]');
    const ratioBefore = await ratio.inputValue(), protectedCore = await core(phone.page), protectedRevision = await revision(phone.page);
    await ratio.fill('8/');
    await phone.page.waitForTimeout(80);
    await tablet.page.evaluate(() => PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));
    await advance(tablet);
    await saved(tablet); await phone.page.waitForTimeout(1800);
    assert.equal(await ratio.inputValue(), '8/'); sameCore(await core(phone.page), protectedCore); assert.equal(await revision(phone.page), protectedRevision);
    await ratio.fill(ratioBefore); await phone.page.evaluate(() => document.activeElement.blur()); await phone.page.waitForTimeout(80); await foreground(phone);
    // A newer-head write guard preserves even reverted input; it must not be
    // cleared by the test. Confirm refusal and reopen the isolated document.
    await assert.rejects(phone.page.evaluate(()=>PocketDeviceCloud.archive('load')),/未保存|未提交/);
    sameCore(await core(phone.page),protectedCore);
    assert.equal(await ratio.inputValue(),ratioBefore);
    await phone.page.reload({waitUntil:'networkidle'});await phone.page.evaluate(()=>__auth({uid:'A'}));
    await phone.page.waitForFunction(()=>PocketDeviceCloud.identity()?.uid==='A'&&PocketDeviceCloud.dataStatus().state==='ready');
    await caughtUp(phone); await phone.page.waitForFunction(() => PocketNavigation.current().page === 'video-learning');
    await tablet.page.evaluate(() => PocketNavigation.navigate({page:'home'}));
    await tablet.page.locator('#home-review-shortcut').click(); await tablet.page.locator('#daily-reverse-review-entry').click();
    await saved(tablet); await caughtUp(phone); await phone.page.waitForFunction(() => PocketNavigation.current().page === 'daily-review');
    sameCore(await core(phone.page), await core(tablet.page));
    const focus = await tablet.page.evaluate(async () => {
      await PocketCloudSession.check();
      let groupId, subject;
      const next = PocketStorage.updateState(PocketStorage.loadState(), state => {
        const material = state.materials.find(item => item.groups.some(group => Number.isSafeInteger(group.start) && group.start > 0 && !group.questionsInactive));
        const index = material.groups.findIndex(group => Number.isSafeInteger(group.start) && group.start > 0 && !group.questionsInactive);
        PocketFocusReview.add(state, material.id, index, String(material.groups[index].start), true);
        subject = PocketFocusReview.root(state).questions.at(-1).subjectKey;
        const selected = PocketFocusReview.available(state, subject).slice(0,1).map(item => item.id);
        groupId = PocketFocusReview.create(state, subject, 1, selected); PocketFocusReview.start(state, groupId);
      }); PocketSyncMemory.apply(next); PocketFocusReviewUI.open({subject,focusGroup:groupId});
      return {groupId};
    });
    await trainingEntry(tablet.page,'#focus-review');
    await saved(tablet); await caughtUp(phone);
    await phone.page.waitForFunction(id => PocketNavigation.current().page === 'focus-review' && PocketNavigation.current().focusGroup === id, focus.groupId);
    sameCore(await core(phone.page), await core(tablet.page));
    await tablet.page.evaluate(()=>PocketVideoLearningUI.open({view:'question'}));await advance(tablet);await saved(tablet);await caughtUp(phone);
    await phone.page.waitForFunction(id=>PocketNavigation.current().page==='video-learning'&&PocketNavigation.current().underlying?.page==='focus-review'&&PocketNavigation.current().underlying.focusGroup===id,focus.groupId);
    const unchangedCore = await core(tablet.page);
    const invalidPositionBackup = await tablet.page.evaluate(async () => {
      const report = await PocketDeviceCloud.inspect(), backup = report.remote.snapshot.backup;
      return PocketLearningBackup.createFromEntries(backup.entries.map(entry => {
        if(entry.key!==PocketLearningContinuation.SLOT)return {key:entry.key,content:entry.content};
        const value=JSON.parse(entry.content);value.position.view={page:'video-learning',view:'question',videoId:'missing-isolated-record'};
        return {key:entry.key,content:JSON.stringify(value)};
      }));
    });
    await publishIsolatedBackup(invalidPositionBackup); await foreground(tablet); await foreground(phone);
    await caughtUp(tablet); await caughtUp(phone);
    await tablet.page.waitForFunction(()=>PocketNavigation.current().page==='home');
    sameCore(await core(tablet.page),unchangedCore);sameCore(await core(phone.page),unchangedCore);
    const legacy = await tablet.page.evaluate(async () => {
      const report=await PocketDeviceCloud.inspect();return PocketLearningBackup.createFromEntries(report.remote.snapshot.backup.entries.map(entry=>({key:entry.key,content:entry.key===PocketLearningContinuation.SLOT?JSON.stringify({page:'home',scrollY:900,openDetails:['pocket-settings']}):entry.content})));
    });
    await publishIsolatedBackup(legacy); await foreground(tablet); await foreground(phone); await caughtUp(tablet);await caughtUp(phone);
    sameCore(await core(tablet.page),unchangedCore);
    await tablet.page.evaluate(()=>PocketNavigation.navigate({page:'training',view:'overview'}));
    await tablet.page.locator('#training-build').click(); await saved(tablet);await caughtUp(phone);
    await phone.page.waitForFunction(()=>PocketNavigation.current().page==='training'&&PocketNavigation.current().view==='model');
    const modelInput=tablet.page.locator('#training-purpose'), oldModelValue=await modelInput.inputValue();
    await modelInput.fill(oldModelValue+'\nisolated-saved-model-note');
    await saved(tablet);await caughtUp(phone);
    assert.ok(await phone.page.locator('#training-purpose').inputValue()===oldModelValue+'\nisolated-saved-model-note','模型输入应完整一致，不输出正文');
    await tablet.page.evaluate(()=>document.activeElement.blur());
    for(const mode of ['intro','continuous']) {
      await tablet.page.evaluate(view=>PocketVideoLearningUI.open({view,learningMode:'topDown'}),mode);
      await tablet.page.locator('#video-learning-system .video-learning-step-actions button').nth(1).click(); await saved(tablet);await caughtUp(phone);
      await phone.page.waitForFunction(view=>PocketNavigation.current().page==='video-learning'&&PocketNavigation.current().view===view,mode);
      assert.equal(await phone.page.evaluate(view=>PocketVideoLearning.progress(PocketStorage.loadState())[view],mode),await tablet.page.evaluate(view=>PocketVideoLearning.progress(PocketStorage.loadState())[view],mode));
    }
    await tablet.page.evaluate(async()=>{
      await PocketCloudSession.check();
      const next=PocketStorage.updateState(PocketStorage.loadState(),state=>{
        const material=state.materials.find(item=>item.groups.some(group=>!group.questionsInactive));
        state.activeSessionType='learning';state.currentSession={materialId:material.id,currentStep:'output',mode:'review'};
        PocketExecutor.startRun(state,{groupIndex:material.groups.findIndex(group=>!group.questionsInactive),mode:'review'});
      });PocketSyncMemory.apply(next,{deferNavigation:true});PocketNavigation.resumeLearning({page:'learning'});
    });
    await trainingEntry(tablet.page,'#pocket-main');await saved(tablet);await caughtUp(phone);
    await phone.page.waitForFunction(()=>PocketNavigation.current().page==='learning'&&PocketNavigation.current().outputPage==='questions');
    sameCore(await core(phone.page),await core(tablet.page));
    assert.ok(await phone.page.evaluate(()=>JSON.stringify(PocketNavigation.current().context))===await tablet.page.evaluate(()=>JSON.stringify(PocketNavigation.current().context)),'主任务 Group/Run 上下文应一致');
    await phone.page.close();phone.page=await phone.context.newPage();pages.add(phone.page);phone.page.on('pageerror',error=>errors.push(error.message));
    await phone.page.goto(origin,{waitUntil:'networkidle'});
    assert.equal(await phone.page.evaluate(()=>PocketNavigation.current().page),'learning');
    assert.equal(await phone.page.evaluate(()=>PocketNavigation.current().outputPage),'questions');
    await phone.page.evaluate(()=>__auth({uid:'A'}));await caughtUp(phone);
    const beforeConflict = cloud.stats.commits;
    for (const [client, buttonIndex] of [[tablet,1],[phone,0]]) {
      await client.page.evaluate(() => PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));
      if(buttonIndex===0)await nextQuestion(client);else await advance(client);
      await client.page.waitForFunction(() => !!localStorage.getItem(PocketLearningContinuation.KEY));
    }
    offline.add(tablet.context); offline.add(phone.context); await tablet.context.setOffline(true); await phone.context.setOffline(true);
    const phoneConflictCore = await core(phone.page);
    offline.delete(tablet.context); await tablet.context.setOffline(false); await tablet.page.evaluate(() => dispatchEvent(new Event('online'))); await saved(tablet);
    offline.delete(phone.context); await phone.context.setOffline(false); await phone.page.evaluate(() => dispatchEvent(new Event('online')));
    await assert.rejects(phone.page.evaluate(()=>PocketDeviceCloud.archive('save')));
    await phone.page.waitForFunction(() => JSON.parse(localStorage.getItem(PocketDeviceSync.META))?.conflict === true);
    sameCore(await core(phone.page), phoneConflictCore); assert.equal(cloud.stats.commits, beforeConflict + 1);
    const rescued = await phone.page.evaluate(async () => {
      const meta = JSON.parse(localStorage.getItem(PocketDeviceSync.META)), copy = await PocketSyncVault.read(meta.rescueKey);
      return {localValid:(await PocketLearningBackup.verify(JSON.stringify(copy.local))).valid,remoteValid:(await PocketLearningBackup.verify(JSON.stringify(copy.remote))).valid,positionPreserved:copy.continuation.some(entry=>entry.key===PocketLearningContinuation.KEY && entry.content)};
    }); assert.equal(rescued.localValid,true);assert.equal(rescued.remoteValid,true);assert.ok(rescued.positionPreserved);
    assert.equal(await phone.page.evaluate(() => localStorage.getItem('pocket-local-reset-v1')), marker);
    assert.equal(await phone.page.evaluate(() => PocketCloudBackup.resetHandoffComplete()), true);
    assert.deepEqual(external, []); assert.deepEqual(errors, []);
    console.log('PASS actual two-device application with real backup: existing binding upgrade, bidirectional video/step/task/relearning/OUTPUT operational mode/daily/focus resume, notes/accuracy/time/full core data, refresh/reopen/no echo, settings excluded, unsaved input protected and revert recognized, offline/reconnect, simultaneous changes retain both verified safety copies, original historical protection, no production requests:', JSON.stringify({ revision: cloud.heads.get('A').revision, commits: cloud.stats.commits }));
  } finally { for (const context of contexts) await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
